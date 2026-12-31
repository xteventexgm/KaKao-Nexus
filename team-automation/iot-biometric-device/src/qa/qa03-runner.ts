import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { BiometricDeviceBridge } from '../bridge/biometric-bridge.js';
import { DEVICE_ROOT, loadConfig } from '../config.js';
import { SecuGenHardwareDriver } from '../hardware/secugen-driver.js';
import { BiometricSqliteStore } from '../store/sqlite-store.js';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function redactHash(hash?: string): string {
  if (!hash) return '(none)';
  return `${hash.slice(0, 15)}...[REDACTED]`;
}

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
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

async function runLocalHardwareCheck(outPath: string) {
  const config = loadConfig();
  const scanner = new SecuGenHardwareDriver(config.helperExePath);
  const store = new BiometricSqliteStore(config.resolvedSqlitePath);
  const bridge = new BiometricDeviceBridge(config, store, scanner, (m) => console.log(m));
  const rl = readline.createInterface({ input, output });

  try {
    const hwInfo = await scanner.getInfo();
    console.log('\n====================================================================');
    console.log(' KAKAO NEXUS — Verificacion Fisica Local SecuGen Hamster Plus (bio-01)');
    console.log(` Hardware: ${hwInfo.model} | DPI: ${hwInfo.image_dpi} | FW: ${hwInfo.fw_version}`);
    console.log(' Nota: Modo local-hardware-only (NO sustituye QA-03 integrado con EMQX/Core)');
    console.log('====================================================================\n');

    let enrolled = store.listIdentities();
    if (enrolled.length === 0) {
      console.log('No hay huellas enroladas en SQLite local. Enrolando EMP-GER-001 ahora...');
      await rl.question('Presiona Enter cuando estes listo para enrolar tu dedo indice (2 capturas)...');
      const cap = await scanner.captureEnroll(config.SCAN_TIMEOUT_MS, config.SCAN_MIN_QUALITY);
      store.upsertIdentity({
        employee_code: 'EMP-GER-001',
        full_name: 'Valeria Mendoza (GG)',
        template_b64: cap.template_b64,
        template_hash: cap.template_hash,
        device_id: config.DEVICE_ID,
        enrolled_at: new Date().toISOString(),
      });
      enrolled = store.listIdentities();
      console.log(`Enrolado EMP-GER-001 (${redactHash(cap.template_hash)}, score=${cap.self_match_score})`);
    }

    await rl.question('\n[1/3] Coloca tu DEDO ENROLADO (match autorizado) y presiona Enter...');
    const matchOutcome = await bridge.scanAndPublish('APPROVAL_SIGN', config.DEFAULT_APPROVAL_ID);

    console.log('\n[2/3] Ahora probaremos 3 lecturas con un DEDO NO ENROLADO (simulando R-BIO-02 en cola offline):');
    const deniedOutcomes = [];
    for (let i = 1; i <= 3; i++) {
      await rl.question(`  Intento ${i}/3: coloca un dedo NO enrolado y presiona Enter...`);
      deniedOutcomes.push(await bridge.scanAndPublish('ACCESS'));
    }

    console.log('\n[3/3] Probando control fisico de LED (ALARM_ON -> 1 s -> ALARM_OFF)...');
    await scanner.setLed(true);
    await sleep(1000);
    await scanner.setLed(false);

    const evidence = {
      suite: 'bio-01-local-hardware-verification',
      scope: 'local_hardware_only_not_integrated_QA03',
      executed_at_utc: new Date().toISOString(),
      hardware: {
        model: hwInfo.model,
        image_width: hwInfo.image_width,
        image_height: hwInfo.image_height,
        image_dpi: hwInfo.image_dpi,
        fw_version: hwInfo.fw_version,
      },
      enrolled_count: enrolled.length,
      match_scan: {
        event_type: matchOutcome.payload.event_type,
        mode: matchOutcome.payload.mode,
        employee_code: matchOutcome.payload.employee_code,
        template_hash_redacted: redactHash(matchOutcome.payload.template_hash),
        confidence: matchOutcome.payload.confidence,
        approval_id: matchOutcome.payload.approval_id,
        message_id: matchOutcome.payload.message_id,
      },
      denied_scans: deniedOutcomes.map((d) => ({
        event_type: d.payload.event_type,
        consecutive_failures: d.payload.consecutive_failures,
        confidence: d.payload.confidence,
        delivered: d.delivered,
        message_id: d.payload.message_id,
      })),
      offline_queue_depth: store.countOfflineEvents(),
      led_physical_test: 'PASS',
      raw_images_transmitted: false,
    };

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(evidence, null, 2), 'utf8');
    console.log(`\nEvidencia fisica local sanitizada guardada en: ${outPath}`);
  } finally {
    rl.close();
    await bridge.shutdown();
    store.close();
  }
}

async function runIntegratedQa03(outPath: string, approvalCode: string) {
  const config = loadConfig();
  const scanner = new SecuGenHardwareDriver(config.helperExePath);
  const store = new BiometricSqliteStore(config.resolvedSqlitePath);
  const bridge = new BiometricDeviceBridge(config, store, scanner, (m) => console.log(m));
  const rl = readline.createInterface({ input, output });

  try {
    const hwInfo = await scanner.getInfo();
    console.log('\n====================================================================');
    console.log(' KAKAO NEXUS — Ejecutor E2E Fisico QA-03 (SecuGen Hamster Plus bio-01)');
    console.log(` Hardware : ${hwInfo.model} | DPI: ${hwInfo.image_dpi} | FW: ${hwInfo.fw_version}`);
    console.log(` MQTT     : ${config.MQTT_BROKER_URL}`);
    console.log(` Backend  : ${config.BACKEND_API_URL}`);
    console.log(` Aprobac. : ${approvalCode}`);
    console.log('====================================================================\n');

    const gerIdentity = store.findIdentity('EMP-GER-001');
    if (!gerIdentity) {
      throw new Error(
        'EMP-GER-001 no esta enrolado en SQLite local. Ejecuta primero: npm run bio:enroll -- --employee EMP-GER-001 --name "Valeria Mendoza (GG)"',
      );
    }
    const mchIdentity = store.findIdentity('EMP-MCH-001');

    const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@aureakakao.ec';
    let adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) {
      adminPassword = await rl.question(`Password de ${adminEmail} en ${config.BACKEND_API_URL}: `);
    }

    const loginRes = await apiJson<{ accessToken: string }>(`${config.BACKEND_API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: adminPassword }),
    });
    if (loginRes.status >= 300 || !loginRes.data.accessToken) {
      throw new Error(`Login admin fallo (HTTP ${loginRes.status})`);
    }
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginRes.data.accessToken}`,
    };

    // Sincronizar hashes reales de huellas fisicas enroladas hacia Backend Core
    const usersRes = await apiJson<Array<{ id: string; email: string }>>(`${config.BACKEND_API_URL}/users`, {
      headers: authHeaders,
    });
    const syncIdentity = async (email: string, empCode: string, hash: string) => {
      const target = usersRes.data.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (!target) return false;
      const bind = await apiJson(`${config.BACKEND_API_URL}/users/${target.id}/biometric`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ employeeCode: empCode, templateHash: hash, deviceId: config.DEVICE_ID }),
      });
      return bind.status < 300;
    };

    const syncedGer = await syncIdentity('gerencia@aureakakao.ec', gerIdentity.employee_code, gerIdentity.template_hash);
    const syncedMch = mchIdentity
      ? await syncIdentity('gerente.mch@aureakakao.ec', mchIdentity.employee_code, mchIdentity.template_hash)
      : false;
    console.log(`Sincronizacion template_hash -> Core: EMP-GER-001=${syncedGer}, EMP-MCH-001=${syncedMch}`);

    // Estado previo (before)
    const approvalBefore = await apiJson<Record<string, unknown>>(
      `${config.BACKEND_API_URL}/approvals/${approvalCode}`,
      { headers: authHeaders },
    );
    const whBeforeRes = await apiJson<Array<Record<string, unknown>>>(
      `${config.BACKEND_API_URL}/sites/SEDE-MCH/warehouses`,
      { headers: authHeaders },
    );
    const bodBefore = whBeforeRes.data.find((w) => w.id === config.WAREHOUSE_ID);

    // Conectar MQTT 5.0 QoS 2
    await bridge.connectMqtt();
    for (let i = 0; i < 20 && !bridge.getState().connected; i++) {
      await sleep(300);
    }
    if (!bridge.getState().connected) {
      throw new Error(`No se pudo conectar a EMQX (${config.MQTT_BROKER_URL}). Verifica .env y red.`);
    }

    // FASE 1: Prueba negativa SoD (opcional si EMP-MCH-001 fue enrolado con otro dedo)
    let sodResult: Record<string, unknown> = { skipped: true, reason: 'EMP-MCH-001 no enrolado localmente' };
    if (mchIdentity && syncedMch) {
      bridge.setMode('APPROVAL_SIGN', approvalCode);
      await rl.question('\n[FASE 1 - SoD Negativo] Coloca el dedo de EMP-MCH-001 (creador de la OC) y presiona Enter...');
      const sodScan = await bridge.scanAndPublish('APPROVAL_SIGN', approvalCode);
      await sleep(1500);
      const afterSod = await apiJson<Record<string, unknown>>(
        `${config.BACKEND_API_URL}/approvals/${approvalCode}`,
        { headers: authHeaders },
      );
      sodResult = {
        skipped: false,
        message_id: sodScan.payload.message_id,
        employee_code: sodScan.payload.employee_code,
        approval_status_after_attempt: afterSod.data.status,
        sod_enforced: afterSod.data.status === 'PENDIENTE',
      };
    }

    // FASE 2: R-BIO-02 (3 huellas fisicas no registradas -> bloqueo BOD-MCH-A + LED ALARM_ON)
    bridge.setMode('ACCESS');
    console.log('\n[FASE 2 - R-BIO-02] Escanea 3 veces un DEDO NO REGISTRADO para disparar bloqueo preventivo:');
    const deniedScans = [];
    for (let i = 1; i <= 3; i++) {
      await rl.question(`  Intento denegado ${i}/3: coloca un dedo NO registrado y presiona Enter...`);
      const out = await bridge.scanAndPublish('ACCESS');
      deniedScans.push({
        attempt: i,
        message_id: out.payload.message_id,
        event_type: out.payload.event_type,
        consecutive_failures: out.payload.consecutive_failures,
        delivered: out.delivered,
      });
      await sleep(800);
    }
    await sleep(1500);
    const whAfterDeny = await apiJson<Array<Record<string, unknown>>>(
      `${config.BACKEND_API_URL}/sites/SEDE-MCH/warehouses`,
      { headers: authHeaders },
    );
    const bodAfterDeny = whAfterDeny.data.find((w) => w.id === config.WAREHOUSE_ID);

    // FASE 3: R-BIO-03 (Firma fisica autorizada EMP-GER-001 -> APR-2027-0042 APROBADA BIOMETRIC_PHYSICAL)
    bridge.setMode('APPROVAL_SIGN', approvalCode);
    await rl.question(`\n[FASE 3 - R-BIO-03] Coloca el dedo autorizado EMP-GER-001 (Valeria Mendoza GG) para firmar ${approvalCode} y presiona Enter...`);
    const signScan = await bridge.scanAndPublish('APPROVAL_SIGN', approvalCode);
    await sleep(2000);
    const approvalAfter = await apiJson<Record<string, unknown>>(
      `${config.BACKEND_API_URL}/approvals/${approvalCode}`,
      { headers: authHeaders },
    );

    // FASE 4: Cola offline SQLite (desconectar MQTT, escanear huella real, reconectar y verificar replay)
    console.log('\n[FASE 4 - Cola Offline SQLite] Desconectando MQTT temporalmente para capturar 1 lectura fisica offline...');
    await bridge.shutdown();
    await rl.question('  Con MQTT desconectado, coloca tu dedo autorizado (modo ACCESS) y presiona Enter...');
    const offlineScan = await bridge.scanAndPublish('ACCESS');
    const queueBeforeReconnect = store.countOfflineEvents();

    console.log('  Reconectando a EMQX para reenvio automatico con replayed=true...');
    await bridge.connectMqtt();
    for (let i = 0; i < 20 && (!bridge.getState().connected || store.countOfflineEvents() > 0); i++) {
      await sleep(400);
    }
    const queueAfterReconnect = store.countOfflineEvents();

    const evidence = {
      suite: 'QA-03-biometric-physical-e2e',
      executed_at_utc: new Date().toISOString(),
      hardware: {
        device_id: config.DEVICE_ID,
        model: hwInfo.model,
        image_dpi: hwInfo.image_dpi,
        fw_version: hwInfo.fw_version,
        connection: 'USB PC Windows x64 (Camino B)',
      },
      before: {
        approval_code: approvalCode,
        approval_status: approvalBefore.data.status,
        warehouse_dispatch_blocked: bodBefore?.dispatchBlocked,
      },
      phase_1_sod_negative: sodResult,
      phase_2_r_bio_02_three_denials: {
        scans: deniedScans,
        warehouse_dispatch_blocked_after: bodAfterDeny?.dispatchBlocked,
        warehouse_blocked_reason: bodAfterDeny?.blockedReason,
        remote_alarm_led_active: bridge.getState().alarmActive,
      },
      phase_3_r_bio_03_biometric_sign: {
        message_id: signScan.payload.message_id,
        employee_code: signScan.payload.employee_code,
        template_hash_redacted: redactHash(signScan.payload.template_hash),
        confidence: signScan.payload.confidence,
        approval_status_after: approvalAfter.data.status,
        verification_method: approvalAfter.data.verificationMethod,
        decided_at: approvalAfter.data.decidedAt,
      },
      phase_4_offline_sqlite_replay: {
        offline_message_id: offlineScan.payload.message_id,
        delivered_while_offline: offlineScan.delivered,
        queue_depth_before_reconnect: queueBeforeReconnect,
        queue_depth_after_reconnect: queueAfterReconnect,
        replayed_successfully: queueBeforeReconnect >= 1 && queueAfterReconnect === 0,
      },
      raw_images_or_templates_transmitted: false,
    };

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(evidence, null, 2), 'utf8');
    console.log(`\n=== QA-03 completado. Evidencia sanitizada guardada en: ${outPath} ===`);
  } finally {
    rl.close();
    await bridge.shutdown();
    store.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const localOnly = args.includes('--local-hardware-only');
  const approvalCode = getArg(args, '--approval') ?? loadConfig().DEFAULT_APPROVAL_ID;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const defaultOut = path.resolve(
    DEVICE_ROOT,
    'data',
    localOnly ? `bio01-local-hw-${stamp}.json` : `QA-03-physical-${stamp}.json`,
  );
  const outPath = getArg(args, '--out') ?? defaultOut;

  if (localOnly) {
    await runLocalHardwareCheck(outPath);
  } else {
    await runIntegratedQa03(outPath, approvalCode);
  }
}

main().catch((err) => {
  console.error(`[QA-03] Error: ${(err as Error).message}`);
  process.exit(1);
});
