import './instrumentation.js';
import fs from 'node:fs';
import http from 'node:http';
import mqtt, { type IClientOptions, type MqttClient } from 'mqtt';
import { MQTT_QOS, MQTT_TOPIC_PATTERNS } from '@kakao-nexus/contracts';
import { HttpCoreBridgeClient } from './bridge/core-bridge-client.js';
import { loadIngestionConfig } from './config.js';
import { TimescaleIotRepository } from './db/iot-repository.js';
import { RedisDeduplicator } from './dedup/redis-dedup.js';
import { RabbitMqRulesSubscriber } from './infra/rabbitmq-rules.js';
import { emitIotLog, shutdownOtel } from './instrumentation.js';
import { IngestionPipeline } from './pipeline/ingestion-pipeline.js';
import { DynamicRuleEngine } from './rules/rule-engine.js';

async function bootstrap() {
  const config = loadIngestionConfig();
  const repo = new TimescaleIotRepository(config.DATABASE_URL);
  const dedup = new RedisDeduplicator(config.REDIS_URL, config.DEDUP_TTL_SECONDS);
  const coreBridge = new HttpCoreBridgeClient(
    config.BACKEND_API_URL,
    config.INTERNAL_API_KEY,
    config.BACKEND_TIMEOUT_MS,
  );

  if (config.RUN_DDL_ON_BOOT) {
    try {
      await repo.runInitDdl();
      emitIotLog('INFO', 'DDL TimescaleDB esquema `iot` verificado correctamente');
    } catch (err) {
      emitIotLog('ERROR', `Error aplicando DDL esquema iot al arranque: ${(err as Error).message}`);
    }
  }

  let mqttClient: MqttClient | null = null;
  let mqttConnected = false;

  const publishCommand = async (topic: string, payloadJson: string): Promise<void> => {
    if (!mqttClient || !mqttConnected) return;
    await new Promise<void>((resolve, reject) => {
      mqttClient?.publish(topic, payloadJson, { qos: MQTT_QOS.CMD, retain: false }, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  };

  const ruleEngine = new DynamicRuleEngine(coreBridge, publishCommand);
  const initialRules = await repo.loadDynamicRules();
  if (initialRules.length > 0) {
    ruleEngine.hydrateFromDb(initialRules);
    emitIotLog('INFO', `Reglas dinamicas cargadas desde PostgreSQL: ${initialRules.length}`);
  }

  const initialDevices = await repo.loadActiveDevices();
  const pipeline = new IngestionPipeline(
    repo,
    dedup,
    ruleEngine,
    coreBridge,
    config.LATE_TELEMETRY_THRESHOLD_SECONDS,
    initialDevices,
  );

  // Refresco periodico del catalogo de dispositivos activos
  const deviceRefreshTimer = setInterval(() => {
    void repo.loadActiveDevices().then((set) => pipeline.setActiveDevices(set));
  }, 60_000);
  deviceRefreshTimer.unref();

  // Suscripcion RabbitMQ para recarga en caliente de reglas (`rules.updated`)
  const rabbitRules = new RabbitMqRulesSubscriber(config.RABBITMQ_URL, ruleEngine);
  await rabbitRules.start();

  // Conexion MQTT 5.0 persistente (clean_start = false) hacia EMQX 5.8
  const mqttOpts: IClientOptions = {
    protocolVersion: 5,
    clientId: 'kakao-svc-ingestion',
    username: config.MQTT_INGESTION_USER,
    password: config.MQTT_INGESTION_PASSWORD,
    clean: false,
    properties: {
      sessionExpiryInterval: 7200,
    },
    reconnectPeriod: 3000,
    connectTimeout: 8000,
    keepalive: 30,
  };

  if (config.MQTT_BROKER_URL.startsWith('mqtts://')) {
    mqttOpts.rejectUnauthorized = config.MQTT_REJECT_UNAUTHORIZED;
    if (config.MQTT_CA_CERT_PATH && fs.existsSync(config.MQTT_CA_CERT_PATH)) {
      mqttOpts.ca = fs.readFileSync(config.MQTT_CA_CERT_PATH);
    }
  }

  mqttClient = mqtt.connect(config.MQTT_BROKER_URL, mqttOpts);

  mqttClient.on('connect', () => {
    mqttConnected = true;
    emitIotLog('INFO', `Conectado a EMQX (${config.MQTT_BROKER_URL}) como ${config.MQTT_INGESTION_USER}`);

    mqttClient?.subscribe(
      {
        [MQTT_TOPIC_PATTERNS.ANY_TELEMETRY]: { qos: MQTT_QOS.CLIMATE },
        [MQTT_TOPIC_PATTERNS.ANY_EVENT]: { qos: MQTT_QOS.BIOMETRIC },
        [MQTT_TOPIC_PATTERNS.ANY_STATUS]: { qos: MQTT_QOS.STATUS },
      },
      (err) => {
        if (err) {
          emitIotLog('ERROR', `Fallo suscripcion MQTT: ${err.message}`);
        } else {
          emitIotLog('INFO', 'Suscrito a aureakakao/+/+/+/{telemetry,event,status} (MQTT 5.0)');
        }
      },
    );
  });

  mqttClient.on('offline', () => {
    mqttConnected = false;
    emitIotLog('WARN', 'Conexion MQTT offline — reintentando automaticamente...');
  });

  mqttClient.on('error', (err) => {
    emitIotLog('ERROR', `Error cliente MQTT: ${err.message}`);
  });

  mqttClient.on('message', (topic, messageBuffer) => {
    void pipeline
      .processMessage(topic, messageBuffer.toString('utf8'))
      .catch((err) => {
        emitIotLog('ERROR', `Error no controlado en pipeline MQTT: ${(err as Error).message}`, { topic });
      });
  });

  // Servidor HTTP de health probes (/health/live y /health/ready)
  const healthServer = http.createServer((req, res) => {
    if (req.url === '/health/live') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', service: 'iot-ingestion-svc', timestamp: new Date().toISOString() }));
      return;
    }

    if (req.url === '/health/ready') {
      void Promise.all([repo.checkHealth(), dedup.checkHealth()]).then(([pgUp, redisUp]) => {
        const rabbitUp = rabbitRules.isConnected();
        const ready = pgUp && redisUp && mqttConnected;
        res.writeHead(ready ? 200 : 503, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            status: ready ? 'ready' : 'degraded',
            checks: {
              postgres: { status: pgUp ? 'up' : 'down' },
              redis: { status: redisUp ? 'up' : 'down' },
              mqtt: { status: mqttConnected ? 'up' : 'down' },
              rabbitmq: { status: rabbitUp ? 'up' : 'down' },
            },
            activeRules: ruleEngine.getRulesSnapshot().map((r) => ({ code: r.code, isActive: r.isActive })),
            timestamp: new Date().toISOString(),
          }),
        );
      });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not Found' }));
  });

  healthServer.listen(config.HEALTH_PORT, '0.0.0.0', () => {
    emitIotLog('INFO', `iot-ingestion-svc health server escuchando en :${config.HEALTH_PORT}`);
  });

  const shutdown = async () => {
    emitIotLog('INFO', 'Apagando iot-ingestion-svc limpiamente...');
    clearInterval(deviceRefreshTimer);
    healthServer.close();
    await new Promise<void>((resolve) => mqttClient?.end(false, {}, () => resolve()) ?? resolve());
    await rabbitRules.close();
    await dedup.close();
    await repo.close();
    await shutdownOtel();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

bootstrap().catch((err) => {
  console.error('Error fatal arrancando iot-ingestion-svc:', err);
  process.exit(1);
});
