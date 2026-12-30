import crypto from 'node:crypto';
import fs from 'node:fs';
import mqtt, { type IClientOptions, type MqttClient } from 'mqtt';
import {
  BiometricEventPayloadSchema,
  DeviceCommandPayloadSchema,
  DeviceStatusPayloadSchema,
  MQTT_QOS,
  SITE_TO_TOPIC_SLUG,
  buildMqttTopic,
  type BiometricEventPayload,
  type BiometricMode,
  type DeviceCommandPayload,
} from '@kakao-nexus/contracts';
import type { BioConfig } from '../config.js';
import type { IBiometricScanner } from '../hardware/secugen-driver.js';
import type { BiometricSqliteStore } from '../store/sqlite-store.js';

export interface ScanOutcome {
  payload: BiometricEventPayload;
  delivered: 'mqtt_qos2' | 'queued_offline';
  queueDepth: number;
}

export class BiometricDeviceBridge {
  private client: MqttClient | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private connected = false;
  private mode: BiometricMode = 'ACCESS';
  private activeApprovalId: string;
  private alarmActive = false;
  private failureTimestamps: number[] = [];

  readonly eventTopic: string;
  readonly statusTopic: string;
  readonly cmdTopic: string;

  constructor(
    private readonly config: BioConfig,
    private readonly store: BiometricSqliteStore,
    private readonly scanner: IBiometricScanner,
    private readonly log: (msg: string) => void = (m) => console.log(m),
  ) {
    const slug = SITE_TO_TOPIC_SLUG[config.SITE_ID];
    this.eventTopic = buildMqttTopic(slug, 'biometric', config.DEVICE_ID, 'event');
    this.statusTopic = buildMqttTopic(slug, 'biometric', config.DEVICE_ID, 'status');
    this.cmdTopic = buildMqttTopic(slug, 'biometric', config.DEVICE_ID, 'cmd');
    this.activeApprovalId = config.DEFAULT_APPROVAL_ID;
  }

  getState() {
    return {
      connected: this.connected,
      mode: this.mode,
      activeApprovalId: this.activeApprovalId,
      alarmActive: this.alarmActive,
      consecutiveFailures: this.getActiveFailureCount(),
      offlineQueueCount: this.store.countOfflineEvents(),
      enrolledCount: this.store.listIdentities().length,
      topics: {
        event: this.eventTopic,
        status: this.statusTopic,
        cmd: this.cmdTopic,
      },
    };
  }

  setMode(mode: BiometricMode, approvalId?: string): void {
    this.mode = mode;
    if (approvalId && approvalId.trim().length > 0) {
      this.activeApprovalId = approvalId.trim();
    }
    this.log(
      `[bio-01] Modo activo: ${this.mode}${this.mode === 'APPROVAL_SIGN' ? ` (approval_id=${this.activeApprovalId})` : ''}`,
    );
  }

  setApprovalId(approvalId: string): void {
    this.activeApprovalId = approvalId.trim();
    this.log(`[bio-01] approval_id actualizado: ${this.activeApprovalId}`);
  }

  private pruneFailures(nowMs: number): void {
    const cutoff = nowMs - this.config.FAILURE_WINDOW_MS;
    this.failureTimestamps = this.failureTimestamps.filter((ts) => ts >= cutoff);
  }

  getActiveFailureCount(nowMs = Date.now()): number {
    this.pruneFailures(nowMs);
    return this.failureTimestamps.length;
  }

  async connectMqtt(): Promise<void> {
    if (!this.config.MQTT_PASSWORD) {
      this.log('[bio-01] ADVERTENCIA: MQTT_PASSWORD vacio en .env; EMQX con auth habilitada rechazara la conexion.');
    }

    const lwtPayload = DeviceStatusPayloadSchema.parse({
      device_id: this.config.DEVICE_ID,
      site_id: this.config.SITE_ID,
      status: 'offline',
      timestamp: new Date().toISOString(),
      firmware_version: this.config.FIRMWARE_VERSION,
    });

    const opts: IClientOptions = {
      protocolVersion: 5,
      clientId: `kakao-${this.config.DEVICE_ID}`,
      username: this.config.MQTT_USERNAME,
      password: this.config.MQTT_PASSWORD,
      clean: false,
      reconnectPeriod: 3000,
      connectTimeout: 8000,
      keepalive: 30,
      will: {
        topic: this.statusTopic,
        payload: Buffer.from(JSON.stringify(lwtPayload), 'utf8'),
        qos: MQTT_QOS.STATUS,
        retain: true,
      },
    };

    if (this.config.MQTT_BROKER_URL.startsWith('mqtts://')) {
      opts.rejectUnauthorized = this.config.MQTT_REJECT_UNAUTHORIZED;
      if (this.config.MQTT_CA_CERT_PATH && fs.existsSync(this.config.MQTT_CA_CERT_PATH)) {
        opts.ca = fs.readFileSync(this.config.MQTT_CA_CERT_PATH);
      }
    }

    this.client = mqtt.connect(this.config.MQTT_BROKER_URL, opts);

    this.client.on('connect', () => {
      this.connected = true;
      this.log(`[bio-01] Conectado a EMQX (${this.config.MQTT_BROKER_URL}) como ${this.config.MQTT_USERNAME}`);

      this.client?.subscribe(this.cmdTopic, { qos: MQTT_QOS.CMD }, (err) => {
        if (err) {
          this.log(`[bio-01] Error suscribiendo a ${this.cmdTopic}: ${err.message}`);
        } else {
          this.log(`[bio-01] Suscrito a comandos: ${this.cmdTopic} (QoS ${MQTT_QOS.CMD})`);
        }
      });

      this.publishStatus('online');
      this.startHeartbeat();
      void this.flushOfflineQueue();
    });

    this.client.on('offline', () => {
      this.connected = false;
      this.log('[bio-01] Broker MQTT desconectado — los eventos se guardaran en cola offline SQLite.');
    });

    this.client.on('close', () => {
      this.connected = false;
    });

    this.client.on('error', (err) => {
      this.log(`[bio-01] Error MQTT: ${err.message}`);
    });

    this.client.on('message', (topic, rawMessage) => {
      if (topic === this.cmdTopic) {
        void this.handleCommandMessage(rawMessage.toString('utf8'));
      }
    });
  }

  async handleCommandMessage(rawJson: string): Promise<void> {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawJson);
    } catch {
      this.log('[bio-01] Comando MQTT descartado: JSON invalido.');
      return;
    }

    const result = DeviceCommandPayloadSchema.safeParse(parsedJson);
    if (!result.success) {
      this.log(`[bio-01] Comando MQTT rechazado por contrato estricto: ${JSON.stringify(result.error.flatten().fieldErrors)}`);
      return;
    }

    const cmd: DeviceCommandPayload = result.data;
    if (cmd.target_device_id !== this.config.DEVICE_ID) {
      return;
    }

    this.log(`[bio-01] Comando recibido (${cmd.action}, command_id=${cmd.command_id})`);

    switch (cmd.action) {
      case 'SET_MODE': {
        const nextMode = cmd.payload.mode;
        if (nextMode === 'ACCESS' || nextMode === 'APPROVAL_SIGN') {
          const approvalId =
            typeof cmd.payload.approval_id === 'string' ? cmd.payload.approval_id : undefined;
          this.setMode(nextMode, approvalId);
        }
        break;
      }
      case 'ALARM_ON': {
        this.alarmActive = true;
        this.log('[bio-01] ALARMA ACTIVADA remotamente — encendiendo LED del lector fisico.');
        await this.scanner.setLed(true).catch(() => undefined);
        break;
      }
      case 'ALARM_OFF': {
        this.alarmActive = false;
        this.log('[bio-01] Alarma desactivada remotamente — apagando LED del lector fisico.');
        await this.scanner.setLed(false).catch(() => undefined);
        break;
      }
      case 'SET_INTERVAL': {
        const ms = Number(cmd.payload.heartbeat_ms);
        if (Number.isFinite(ms) && ms >= 5000 && ms <= 300000) {
          this.startHeartbeat(ms);
          this.log(`[bio-01] Intervalo heartbeat actualizado a ${ms} ms`);
        }
        break;
      }
    }
  }

  private startHeartbeat(intervalMs = this.config.HEARTBEAT_INTERVAL_MS): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }
    this.heartbeatTimer = setInterval(() => {
      if (this.connected) {
        this.publishStatus('online');
      }
    }, intervalMs);
    this.heartbeatTimer.unref();
  }

  publishStatus(status: 'online' | 'offline'): void {
    if (!this.client || !this.connected) return;

    const payload = DeviceStatusPayloadSchema.parse({
      device_id: this.config.DEVICE_ID,
      site_id: this.config.SITE_ID,
      status,
      timestamp: new Date().toISOString(),
      firmware_version: this.config.FIRMWARE_VERSION,
    });

    this.client.publish(
      this.statusTopic,
      JSON.stringify(payload),
      { qos: MQTT_QOS.STATUS, retain: true },
    );
  }

  /**
   * Realiza una lectura REAL en el lector fisico SecuGen Hamster Plus,
   * ejecuta matching 1:N localmente (NUNCA envia imagenes ni templates crudos)
   * y publica el evento firmado con QoS 2 o lo encola en SQLite si no hay red.
   */
  async scanAndPublish(overrideMode?: BiometricMode, overrideApprovalId?: string): Promise<ScanOutcome> {
    const activeMode = overrideMode ?? this.mode;
    const approvalId = overrideApprovalId ?? this.activeApprovalId;
    const enrolled = this.store.listIdentities();

    const verification = await this.scanner.captureVerify(
      enrolled,
      this.config.SCAN_TIMEOUT_MS,
      this.config.SCAN_MIN_QUALITY,
      this.config.SECURITY_LEVEL,
    );

    const nowMs = Date.now();
    let payloadInput: Record<string, unknown>;

    if (verification.matched && verification.employee_code && verification.template_hash) {
      this.failureTimestamps = [];
      payloadInput = {
        message_id: crypto.randomUUID(),
        device_id: this.config.DEVICE_ID,
        site_id: this.config.SITE_ID,
        warehouse_id: this.config.WAREHOUSE_ID,
        timestamp: new Date(nowMs).toISOString(),
        event_type: 'FINGERPRINT_MATCH',
        mode: activeMode,
        employee_code: verification.employee_code,
        template_hash: verification.template_hash,
        confidence: verification.confidence,
        consecutive_failures: 0,
        ...(activeMode === 'APPROVAL_SIGN' ? { approval_id: approvalId } : {}),
        replayed: false,
      };
    } else {
      this.pruneFailures(nowMs);
      this.failureTimestamps.push(nowMs);
      const consecutiveFailures = this.failureTimestamps.length;

      payloadInput = {
        message_id: crypto.randomUUID(),
        device_id: this.config.DEVICE_ID,
        site_id: this.config.SITE_ID,
        warehouse_id: this.config.WAREHOUSE_ID,
        timestamp: new Date(nowMs).toISOString(),
        event_type: 'FINGERPRINT_DENIED',
        mode: activeMode,
        employee_code: '',
        confidence: verification.confidence,
        consecutive_failures: consecutiveFailures,
        ...(activeMode === 'APPROVAL_SIGN' ? { approval_id: approvalId } : {}),
        replayed: false,
      };
    }

    // Validacion estricta (.strict()) contra @kakao-nexus/contracts (Regla de Oro Biometrica)
    const validated = BiometricEventPayloadSchema.parse(payloadInput);
    return this.publishOrQueueEvent(validated);
  }

  async emitTamperEvent(): Promise<ScanOutcome> {
    const validated = BiometricEventPayloadSchema.parse({
      message_id: crypto.randomUUID(),
      device_id: this.config.DEVICE_ID,
      site_id: this.config.SITE_ID,
      warehouse_id: this.config.WAREHOUSE_ID,
      timestamp: new Date().toISOString(),
      event_type: 'TAMPER',
      mode: 'ACCESS',
      employee_code: '',
      confidence: 0,
      consecutive_failures: Math.max(this.getActiveFailureCount(), 1),
      replayed: false,
    });
    return this.publishOrQueueEvent(validated);
  }

  async publishOrQueueEvent(payload: BiometricEventPayload): Promise<ScanOutcome> {
    const safePayload = BiometricEventPayloadSchema.parse(payload);
    const serialized = JSON.stringify(safePayload);

    if (this.client && this.connected) {
      try {
        await this.publishQos2(this.eventTopic, serialized);
        return {
          payload: safePayload,
          delivered: 'mqtt_qos2',
          queueDepth: this.store.countOfflineEvents(),
        };
      } catch (err) {
        this.log(`[bio-01] Fallo publicacion QoS 2, encolando en SQLite: ${(err as Error).message}`);
      }
    }

    this.store.enqueueOfflineEvent(this.eventTopic, MQTT_QOS.BIOMETRIC, serialized);
    return {
      payload: safePayload,
      delivered: 'queued_offline',
      queueDepth: this.store.countOfflineEvents(),
    };
  }

  async flushOfflineQueue(): Promise<number> {
    if (!this.client || !this.connected) return 0;

    const pending = this.store.listOfflineEvents(100);
    if (pending.length === 0) return 0;

    this.log(`[bio-01] Reenviando ${pending.length} evento(s) desde cola offline SQLite (replayed=true)...`);
    let flushed = 0;

    for (const row of pending) {
      if (!this.connected) break;
      try {
        const parsed = JSON.parse(row.payload_json) as Record<string, unknown>;
        const replayedPayload = BiometricEventPayloadSchema.parse({
          ...parsed,
          replayed: true,
        });
        await this.publishQos2(row.topic, JSON.stringify(replayedPayload));
        this.store.removeOfflineEvent(row.id);
        flushed += 1;
      } catch (err) {
        this.store.incrementQueueAttempt(row.id);
        this.log(`[bio-01] Error reenviando evento offline id=${row.id}: ${(err as Error).message}`);
        break;
      }
    }

    if (flushed > 0) {
      this.log(`[bio-01] Cola offline drenada: ${flushed} evento(s) entregados en QoS 2.`);
    }
    return flushed;
  }

  private publishQos2(topic: string, message: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.client) {
        reject(new Error('Cliente MQTT no inicializado'));
        return;
      }
      this.client.publish(topic, message, { qos: MQTT_QOS.BIOMETRIC, retain: false }, (err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve();
      });
    });
  }

  async shutdown(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.client) {
      if (this.connected) {
        this.publishStatus('offline');
      }
      await new Promise<void>((resolve) => {
        this.client?.end(false, {}, () => resolve());
      });
      this.client = null;
      this.connected = false;
    }
    await this.scanner.setLed(false).catch(() => undefined);
  }
}
