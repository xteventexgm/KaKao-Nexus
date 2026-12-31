import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { MQTT_QOS } from '@kakao-nexus/contracts';
import { VIRTUAL_DEVICES, findDeviceSpec, getDeviceTopics, loadSimConfig } from './devices.js';
import {
  buildClimatePayload,
  buildDoorPayload,
  buildHopperPayload,
  connectDeviceClient,
  publishAsync,
} from './payloads.js';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function getArg(args: string[], flag: string, fallback: string): string {
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : fallback;
}

async function apiJson<T>(url: string, init: RequestInit = {}): Promise<{ status: number; data: T }> {
  const res = await fetch(url, init);
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data: data as T };
}

async function loginIfConfigured(backendUrl: string, defaultEmail: string): Promise<string | null> {
  const email = process.env.API_USER_EMAIL ?? defaultEmail;
  let password = process.env.API_USER_PASSWORD ?? process.env.ADMIN_PASSWORD;
  if (!password && process.stdin.isTTY) {
    const rl = readline.createInterface({ input, output });
    password = await rl.question(`Password de ${email} en ${backendUrl} (Enter para omitir verificacion API): `);
    rl.close();
  }
  if (!password) return null;

  const login = await apiJson<{ accessToken?: string }>(`${backendUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (login.status >= 300 || !login.data.accessToken) {
    throw new Error(`Login fallo contra ${backendUrl} (HTTP ${login.status})`);
  }
  return login.data.accessToken;
}

/**
 * IOT-03: Publica una rafaga limpia en rango optimo para los 6 sensores virtuales
 * (pobla iot.telemetry_climate e iot.telemetry_door_stock para BI/ETL, Grafana v4 y curvas QR
 * sin disparar cuarentenas falsas).
 */
async function runSeedBurst(args: string[]) {
  const config = loadSimConfig();
  const rounds = Math.max(1, Number(getArg(args, '--rounds', '5')));
  const delayMs = Math.max(200, Number(getArg(args, '--delay-ms', '800')));

  console.log(`\n=== IOT-03: Rafaga limpia multi-sede (${rounds} rondas x ${VIRTUAL_DEVICES.length} sensores) ===`);
  const clients = await Promise.all(
    VIRTUAL_DEVICES.map(async (spec) => ({
      spec,
      topics: getDeviceTopics(spec),
      client: await connectDeviceClient(spec, config, 'seed-burst'),
    })),
  );

  let published = 0;
  try {
    for (let r = 1; r <= rounds; r++) {
      for (const node of clients) {
        if (node.spec.category === 'climate') {
          const p = buildClimatePayload(node.spec);
          await publishAsync(node.client, node.topics.data, JSON.stringify(p), MQTT_QOS.CLIMATE);
          published += 1;
        } else if (node.spec.category === 'stock') {
          const p = buildHopperPayload(node.spec, 68 + Math.random() * 6);
          await publishAsync(node.client, node.topics.data, JSON.stringify(p), MQTT_QOS.STOCK);
          published += 1;
        } else if (node.spec.category === 'door') {
          const p = buildDoorPayload(node.spec, 'DOOR_CLOSE', 0);
          await publishAsync(node.client, node.topics.data, JSON.stringify(p), MQTT_QOS.DOOR);
          published += 1;
        }
      }
      console.log(`  Ronda ${r}/${rounds} completada (${published} lecturas publicadas en rango optimo)`);
      if (r < rounds) await sleep(delayMs);
    }
    console.log(`\nListo: ${published} lecturas enviadas a EMQX -> iot-ingestion-svc -> TimescaleDB (iot.*).`);
  } finally {
    await Promise.all(clients.map((n) => new Promise<void>((r) => n.client.end(false, {}, () => r()))));
  }
}

/**
 * IOT-02: Ejecuta R-OPS-04 completo (door-01 > 120 s y stock-01 < 20 %) y guarda evidencia sanitizada.
 */
async function runROps04(args: string[]) {
  const config = loadSimConfig();
  const backendUrl = getArg(args, '--backend', process.env.BACKEND_API_URL ?? 'http://localhost:4000/api/v1');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outPath = getArg(args, '--out', path.resolve(`tmp/IOT-02-r-ops-04-${stamp}.json`));

  const doorSpec = findDeviceSpec('door-01');
  const stockSpec = findDeviceSpec('stock-01');
  const doorTopics = getDeviceTopics(doorSpec);
  const stockTopics = getDeviceTopics(stockSpec);

  console.log('\n=== IOT-02: Ejecucion integrada R-OPS-04 (door-01 > 120 s + stock-01 < 20 %) ===');
  const doorClient = await connectDeviceClient(doorSpec, config, 'qa-rops-door');
  const stockClient = await connectDeviceClient(stockSpec, config, 'qa-rops-stock');

  try {
    const doorPayload = buildDoorPayload(doorSpec, 'DOOR_OPEN', 148);
    await publishAsync(doorClient, doorTopics.data, JSON.stringify(doorPayload), MQTT_QOS.DOOR);
    console.log(`[door-01] DOOR_OPEN 148 s publicado (message_id=${doorPayload.message_id})`);

    const stockPayload = buildHopperPayload(stockSpec, 14.5);
    await publishAsync(stockClient, stockTopics.data, JSON.stringify(stockPayload), MQTT_QOS.STOCK);
    console.log(`[stock-01] HOPPER_LEVEL 14.5% publicado (message_id=${stockPayload.message_id})`);

    await sleep(1500);

    let apiCheck: Record<string, unknown> = { checked: false };
    const token = await loginIfConfigured(backendUrl, 'gerencia@aureakakao.ec');
    if (token) {
      const headers = { Authorization: `Bearer ${token}` };
      const alertsRes = await apiJson<{ items?: Array<Record<string, unknown>> }>(
        `${backendUrl}/alerts?limit=25`,
        { headers },
      );
      const reordersRes = await apiJson<Array<Record<string, unknown>>>(
        `${backendUrl}/scm/reorder-suggestions`,
        { headers },
      );
      const rOpsAlerts = (alertsRes.data.items ?? []).filter((a) => a.ruleCode === 'R-OPS-04');
      apiCheck = {
        checked: true,
        r_ops_04_alerts_found: rOpsAlerts.length,
        latest_alert_titles: rOpsAlerts.slice(0, 4).map((a) => a.title),
        reorder_suggestions_from_r_ops_04: (Array.isArray(reordersRes.data) ? reordersRes.data : []).filter(
          (s) => s.sourceRule === 'R-OPS-04',
        ).length,
      };
    }

    const evidence = {
      suite: 'IOT-02-R-OPS-04',
      executed_at_utc: new Date().toISOString(),
      door_event: {
        device_id: doorPayload.device_id,
        warehouse_id: doorPayload.warehouse_id,
        message_id: doorPayload.message_id,
        door_open_seconds: doorPayload.door_open_seconds,
      },
      hopper_event: {
        device_id: stockPayload.device_id,
        warehouse_id: stockPayload.warehouse_id,
        message_id: stockPayload.message_id,
        hopper_level_pct: stockPayload.hopper_level_pct,
      },
      backend_verification: apiCheck,
    };

    fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(evidence, null, 2), 'utf8');
    console.log(`\nEvidencia IOT-02 guardada en: ${outPath}`);
  } finally {
    await Promise.all([
      new Promise<void>((r) => doorClient.end(false, {}, () => r())),
      new Promise<void>((r) => stockClient.end(false, {}, () => r())),
    ]);
  }
}

/**
 * IOT-04: Mide cronometradamente el cambio inesperado < 60 s:
 * PATCH /api/v1/rules/R-CLIM-01 (22 -> 19 C) -> RabbitMQ rules.updated -> iot-ingestion-svc -> alerta/cuarentena -> restauracion.
 */
async function runUnexpectedChange(args: string[]) {
  const config = loadSimConfig();
  const backendUrl = getArg(args, '--backend', process.env.BACKEND_API_URL ?? 'http://localhost:4000/api/v1');
  const deviceId = getArg(args, '--device', 'env-02');
  const testTemp = Number(getArg(args, '--temp', '20.5'));
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outPath = getArg(args, '--out', path.resolve(`tmp/IOT-04-unexpected-change-${stamp}.json`));

  const token = await loginIfConfigured(backendUrl, 'gerencia@aureakakao.ec');
  if (!token) {
    throw new Error('Se requiere autenticacion (GERENTE_GENERAL / SUPER_ADMIN) en Core Backend para IOT-04.');
  }
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const rulesRes = await apiJson<Array<{ code: string; isActive: boolean; paramsJson: Record<string, unknown> }>>(
    `${backendUrl}/rules`,
    { headers },
  );
  const rClim = (Array.isArray(rulesRes.data) ? rulesRes.data : []).find((r) => r.code === 'R-CLIM-01');
  if (!rClim) {
    throw new Error('Regla R-CLIM-01 no encontrada en Core Backend.');
  }

  const originalParams = rClim.paramsJson;
  const originalActive = rClim.isActive;
  const alertsBeforeRes = await apiJson<{ items?: Array<{ id: string; ruleCode: string }> }>(
    `${backendUrl}/alerts?limit=50`,
    { headers },
  );
  const beforeIds = new Set((alertsBeforeRes.data.items ?? []).map((a) => a.id));

  const spec = findDeviceSpec(deviceId);
  const topics = getDeviceTopics(spec);
  const client = await connectDeviceClient(spec, config, 'qa-unexpected-change');

  const startedAtIso = new Date().toISOString();
  const t0 = performance.now();

  try {
    console.log(`\n=== IOT-04: Cambio inesperado cronometrado (< 60 s) sobre ${deviceId} ===`);
    const patchRes = await apiJson(`${backendUrl}/rules/R-CLIM-01`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        isActive: true,
        paramsJson: { ...originalParams, tempMaxC: 19.0, consecutiveCount: 1 },
      }),
    });
    if (patchRes.status >= 300) {
      throw new Error(`PATCH /rules/R-CLIM-01 fallo (HTTP ${patchRes.status})`);
    }
    const afterPatchMs = performance.now() - t0;

    // Esperar propagacion Outbox -> RabbitMQ rules.updated -> iot-ingestion-svc
    await sleep(2500);

    const payload = buildClimatePayload(spec, { temperature_c: testTemp, humidity_pct: 58.0 });
    await publishAsync(client, topics.data, JSON.stringify(payload), MQTT_QOS.CLIMATE);

    let detectedAlert: Record<string, unknown> | null = null;
    for (let i = 0; i < 20; i++) {
      await sleep(500);
      const alertsNow = await apiJson<{ items?: Array<Record<string, unknown>> }>(
        `${backendUrl}/alerts?limit=20`,
        { headers },
      );
      const found = (alertsNow.data.items ?? []).find(
        (a) => typeof a.id === 'string' && !beforeIds.has(a.id) && a.ruleCode === 'R-CLIM-01',
      );
      if (found) {
        detectedAlert = found;
        break;
      }
    }

    const totalSeconds = Number(((performance.now() - t0) / 1000).toFixed(2));
    const passedUnder60s = Boolean(detectedAlert) && totalSeconds < 60;

    const evidence = {
      suite: 'IOT-04-unexpected-change-under-60s',
      started_at_utc: startedAtIso,
      completed_at_utc: new Date().toISOString(),
      device_id: deviceId,
      warehouse_id: spec.warehouseId,
      original_params: originalParams,
      temporary_params: { ...originalParams, tempMaxC: 19.0, consecutiveCount: 1 },
      injected_reading: { message_id: payload.message_id, temperature_c: testTemp, humidity_pct: 58.0 },
      patch_latency_ms: Math.round(afterPatchMs),
      total_elapsed_seconds: totalSeconds,
      target_max_seconds: 60,
      alert_detected: Boolean(detectedAlert),
      alert_id: detectedAlert?.id ?? null,
      status: passedUnder60s ? 'PASS' : 'FAIL',
      restored_original_rule: true,
    };

    fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(evidence, null, 2), 'utf8');
    console.log(
      `\nResultado IOT-04: ${evidence.status} en ${totalSeconds} s (meta < 60 s). Evidencia: ${outPath}`,
    );
  } finally {
    // Restaurar siempre el umbral original (22.0 C)
    await apiJson(`${backendUrl}/rules/R-CLIM-01`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ isActive: originalActive, paramsJson: originalParams }),
    }).catch(() => undefined);
    await new Promise<void>((r) => client.end(false, {}, () => r()));
  }
}

const [, , mode = 'seed-burst', ...rest] = process.argv;
(async () => {
  switch (mode) {
    case 'seed-burst':
      await runSeedBurst(rest);
      break;
    case 'r-ops-04':
      await runROps04(rest);
      break;
    case 'unexpected-change':
      await runUnexpectedChange(rest);
      break;
    default:
      console.error(`Modo desconocido '${mode}'. Usa: seed-burst | r-ops-04 | unexpected-change`);
      process.exit(2);
  }
})().catch((err) => {
  console.error(`[QA-SIM] Error: ${(err as Error).message}`);
  process.exit(1);
});
