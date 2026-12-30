import crypto from 'node:crypto';
import { MQTT_QOS } from '@kakao-nexus/contracts';
import { findDeviceSpec, getDeviceTopics, loadSimConfig } from './devices.js';
import {
  buildClimatePayload,
  buildDoorPayload,
  buildHopperPayload,
  connectDeviceClient,
  publishAsync,
} from './payloads.js';

function getArg(args: string[], flag: string, fallback: string): string {
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : fallback;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function runScenario(scenario: string, args: string[]) {
  const config = loadSimConfig();

  switch (scenario) {
    case 'excursion': {
      const deviceId = getArg(args, '--device', 'env-01');
      const temp = Number(getArg(args, '--temp', '28.5'));
      const humidity = Number(getArg(args, '--humidity', '72.0'));
      const count = Number(getArg(args, '--count', '2'));
      const spec = findDeviceSpec(deviceId);
      const topics = getDeviceTopics(spec);
      const client = await connectDeviceClient(spec, config, 'chaos-excursion');
      try {
        for (let i = 1; i <= count; i++) {
          const payload = buildClimatePayload(spec, { temperature_c: temp, humidity_pct: humidity });
          await publishAsync(client, topics.data, JSON.stringify(payload), MQTT_QOS.CLIMATE);
          console.log(
            `[CHAOS R-CLIM-01] Lectura ${i}/${count} publicada en ${topics.data}: T=${temp} C, HR=${humidity}%, message_id=${payload.message_id}`,
          );
          if (i < count) await sleep(1000);
        }
      } finally {
        await new Promise<void>((r) => client.end(false, {}, () => r()));
      }
      break;
    }

    case 'door': {
      const deviceId = getArg(args, '--device', 'door-01');
      const seconds = Number(getArg(args, '--seconds', '145'));
      const spec = findDeviceSpec(deviceId);
      const topics = getDeviceTopics(spec);
      const client = await connectDeviceClient(spec, config, 'chaos-door');
      try {
        const payload = buildDoorPayload(spec, 'DOOR_OPEN', seconds);
        await publishAsync(client, topics.data, JSON.stringify(payload), MQTT_QOS.DOOR);
        console.log(
          `[CHAOS R-OPS-04] Puerta abierta publicada en ${topics.data}: ${seconds}s, message_id=${payload.message_id}`,
        );
      } finally {
        await new Promise<void>((r) => client.end(false, {}, () => r()));
      }
      break;
    }

    case 'hopper': {
      const level = Number(getArg(args, '--level', '14.5'));
      const spec = findDeviceSpec('stock-01');
      const topics = getDeviceTopics(spec);
      const client = await connectDeviceClient(spec, config, 'chaos-hopper');
      try {
        const payload = buildHopperPayload(spec, level);
        await publishAsync(client, topics.data, JSON.stringify(payload), MQTT_QOS.STOCK);
        console.log(
          `[CHAOS R-OPS-04] Nivel bajo tolva publicado en ${topics.data}: ${level}%, message_id=${payload.message_id}`,
        );
      } finally {
        await new Promise<void>((r) => client.end(false, {}, () => r()));
      }
      break;
    }

    case 'duplicate': {
      const deviceId = getArg(args, '--device', 'env-01');
      const spec = findDeviceSpec(deviceId);
      const topics = getDeviceTopics(spec);
      const client = await connectDeviceClient(spec, config, 'chaos-dup');
      try {
        const sharedId = crypto.randomUUID();
        const payload = buildClimatePayload(spec, { message_id: sharedId, temperature_c: 20.1, humidity_pct: 58.0 });
        const raw = JSON.stringify(payload);
        for (let i = 1; i <= 3; i++) {
          await publishAsync(client, topics.data, raw, MQTT_QOS.CLIMATE);
          console.log(`[CHAOS DEDUP] Envio ${i}/3 con MISMO message_id=${sharedId}`);
        }
      } finally {
        await new Promise<void>((r) => client.end(false, {}, () => r()));
      }
      break;
    }

    case 'out-of-range': {
      const deviceId = getArg(args, '--device', 'env-02');
      const spec = findDeviceSpec(deviceId);
      const topics = getDeviceTopics(spec);
      const client = await connectDeviceClient(spec, config, 'chaos-oor');
      try {
        const impossiblePayload = {
          message_id: crypto.randomUUID(),
          device_id: spec.deviceId,
          site_id: spec.siteId,
          warehouse_id: spec.warehouseId,
          timestamp: new Date().toISOString(),
          temperature_c: 148.5,
          humidity_pct: 125.0,
          replayed: false,
        };
        await publishAsync(client, topics.data, JSON.stringify(impossiblePayload), MQTT_QOS.CLIMATE);
        console.log(`[CHAOS OUT-OF-RANGE] Publicado payload imposible (T=148.5 C, HR=125%) -> debe ir a iot.iot_dead_letter`);
      } finally {
        await new Promise<void>((r) => client.end(false, {}, () => r()));
      }
      break;
    }

    case 'malformed': {
      const deviceId = getArg(args, '--device', 'env-02');
      const spec = findDeviceSpec(deviceId);
      const topics = getDeviceTopics(spec);
      const client = await connectDeviceClient(spec, config, 'chaos-malformed');
      try {
        const badPayload = {
          message_id: 'not-a-uuid',
          device_id: spec.deviceId,
          unexpected_extra_field: 'injection_attempt',
        };
        await publishAsync(client, topics.data, JSON.stringify(badPayload), MQTT_QOS.CLIMATE);
        console.log(`[CHAOS MALFORMED] Publicado payload invalido con campo extra -> debe ir a iot.iot_dead_letter`);
      } finally {
        await new Promise<void>((r) => client.end(false, {}, () => r()));
      }
      break;
    }

    case 'late': {
      const deviceId = getArg(args, '--device', 'env-01');
      const minutesAgo = Number(getArg(args, '--minutes-ago', '15'));
      const spec = findDeviceSpec(deviceId);
      const topics = getDeviceTopics(spec);
      const client = await connectDeviceClient(spec, config, 'chaos-late');
      try {
        const oldTs = new Date(Date.now() - minutesAgo * 60_000).toISOString();
        const payload = buildClimatePayload(spec, {
          timestamp: oldTs,
          temperature_c: 29.0,
          humidity_pct: 75.0,
          replayed: true,
        });
        await publishAsync(client, topics.data, JSON.stringify(payload), MQTT_QOS.CLIMATE);
        console.log(
          `[CHAOS LATE/REPLAYED] Publicada lectura tardia (-${minutesAgo} min, replayed=true, T=29 C) -> debe persistirse con is_late=true SIN disparar alerta en vivo`,
        );
      } finally {
        await new Promise<void>((r) => client.end(false, {}, () => r()));
      }
      break;
    }

    case 'lwt': {
      const deviceId = getArg(args, '--device', 'env-03');
      const spec = findDeviceSpec(deviceId);
      const topics = getDeviceTopics(spec);
      const client = await connectDeviceClient(spec, config, 'chaos-lwt');
      console.log(`[CHAOS LWT] ${deviceId} conectado (online). Simulando corte abrupto TCP sin DISCONNECT...`);
      await sleep(1500);
      // Destruir el socket TCP sin paquete MQTT DISCONNECT para que EMQX publique el LWT offline
      client.stream.destroy();
      console.log(`[CHAOS LWT] Socket TCP destruido. EMQX publicara {"status":"offline"} en ${topics.status} tras keepalive.`);
      await sleep(500);
      process.exit(0);
    }

    default:
      console.error(
        `Escenario desconocido: '${scenario}'. Disponibles: excursion | door | hopper | duplicate | out-of-range | malformed | late | lwt`,
      );
      process.exit(2);
  }
}

const [, , scenario = 'excursion', ...rest] = process.argv;
runScenario(scenario, rest).catch((err) => {
  console.error(`[CHAOS] Error: ${(err as Error).message}`);
  process.exit(1);
});
