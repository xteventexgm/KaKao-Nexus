import {
  DeviceCommandPayloadSchema,
  DeviceStatusPayloadSchema,
  MQTT_QOS,
} from '@kakao-nexus/contracts';
import type { MqttClient } from 'mqtt';
import { VIRTUAL_DEVICES, getDeviceTopics, loadSimConfig, type VirtualDeviceSpec } from './devices.js';
import {
  buildClimatePayload,
  buildDoorPayload,
  buildHopperPayload,
  connectDeviceClient,
  publishAsync,
} from './payloads.js';

interface RunningNode {
  spec: VirtualDeviceSpec;
  client: MqttClient;
  timers: NodeJS.Timeout[];
}

async function startFleet() {
  const config = loadSimConfig();
  const running: RunningNode[] = [];

  console.log(`\n=== KAKAO NEXUS — Flota Simulada IoT (${VIRTUAL_DEVICES.length} dispositivos) ===`);
  console.log(`Broker MQTT 5.0: ${config.MQTT_BROKER_URL}\n`);

  for (const spec of VIRTUAL_DEVICES) {
    const topics = getDeviceTopics(spec);
    const client = await connectDeviceClient(spec, config, 'fleet');
    const timers: NodeJS.Timeout[] = [];
    let hopperLevel = spec.baselineHopperPct ?? 72.0;

    client.subscribe(topics.cmd, { qos: MQTT_QOS.CMD });
    client.on('message', (topic, raw) => {
      if (topic !== topics.cmd) return;
      try {
        const parsed = DeviceCommandPayloadSchema.safeParse(JSON.parse(raw.toString('utf8')));
        if (parsed.success) {
          console.log(`[${spec.deviceId}] CMD recibido: ${parsed.data.action}`, parsed.data.payload);
        }
      } catch {
        // ignore invalid cmd
      }
    });

    // Heartbeat periodico
    timers.push(
      setInterval(() => {
        if (!client.connected) return;
        const hb = DeviceStatusPayloadSchema.parse({
          device_id: spec.deviceId,
          site_id: spec.siteId,
          status: 'online',
          timestamp: new Date().toISOString(),
          firmware_version: 'sim-1.0.0',
        });
        client.publish(topics.status, JSON.stringify(hb), { qos: MQTT_QOS.STATUS, retain: true });
      }, config.HEARTBEAT_INTERVAL_MS),
    );

    if (spec.category === 'climate') {
      const emitClimate = async () => {
        if (!client.connected) return;
        const payload = buildClimatePayload(spec);
        await publishAsync(client, topics.data, JSON.stringify(payload), MQTT_QOS.CLIMATE);
        console.log(
          `[${spec.deviceId}/${spec.warehouseId}] T=${payload.temperature_c} C | HR=${payload.humidity_pct}% | id=${payload.message_id.slice(0, 8)}`,
        );
      };
      await emitClimate();
      timers.push(setInterval(() => void emitClimate(), config.CLIMATE_INTERVAL_MS));
    } else if (spec.category === 'stock') {
      const emitHopper = async () => {
        if (!client.connected) return;
        hopperLevel = Math.max(35, hopperLevel - 0.3 + (Math.random() - 0.4) * 0.4);
        const payload = buildHopperPayload(spec, hopperLevel);
        await publishAsync(client, topics.data, JSON.stringify(payload), MQTT_QOS.STOCK);
        console.log(
          `[${spec.deviceId}/${spec.warehouseId}] Tolva=${payload.hopper_level_pct}% | id=${payload.message_id.slice(0, 8)}`,
        );
      };
      await emitHopper();
      timers.push(setInterval(() => void emitHopper(), config.STOCK_INTERVAL_MS));
    } else if (spec.category === 'door') {
      // Estado inicial cerrado saludable
      const payload = buildDoorPayload(spec, 'DOOR_CLOSE', 0);
      await publishAsync(client, topics.data, JSON.stringify(payload), MQTT_QOS.DOOR);
      console.log(`[${spec.deviceId}/${spec.warehouseId}] Puerta cerrada (operacion normal)`);
    }

    running.push({ spec, client, timers });
  }

  console.log('\nFlota activa en rango optimo. Presiona Ctrl+C para detener limpiamente.\n');

  const shutdown = async () => {
    console.log('\nDeteniendo flota IoT...');
    for (const node of running) {
      for (const t of node.timers) clearInterval(t);
      const topics = getDeviceTopics(node.spec);
      const offline = DeviceStatusPayloadSchema.parse({
        device_id: node.spec.deviceId,
        site_id: node.spec.siteId,
        status: 'offline',
        timestamp: new Date().toISOString(),
        firmware_version: 'sim-1.0.0',
      });
      await publishAsync(node.client, topics.status, JSON.stringify(offline), MQTT_QOS.STATUS, true).catch(
        () => undefined,
      );
      await new Promise<void>((resolve) => node.client.end(false, {}, () => resolve()));
    }
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

startFleet().catch((err) => {
  console.error('Error iniciando flota simulada:', err);
  process.exit(1);
});
