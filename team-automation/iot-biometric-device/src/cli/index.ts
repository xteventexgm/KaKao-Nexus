import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { Sha256TemplateHashSchema } from '@kakao-nexus/contracts';
import { loadConfig } from '../config.js';
import { BiometricDeviceBridge } from '../bridge/biometric-bridge.js';
import { SecuGenHardwareDriver } from '../hardware/secugen-driver.js';
import { BiometricSqliteStore } from '../store/sqlite-store.js';

function getFlag(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx >= 0 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag);
}

function redactHash(hash?: string): string {
  if (!hash) return '(none)';
  return `${hash.slice(0, 19)}...${hash.slice(-6)}`;
}

async function cmdInfo() {
  const config = loadConfig();
  const scanner = new SecuGenHardwareDriver(config.helperExePath);
  const info = await scanner.getInfo();
  console.log('\n=== Lector Biometrico Fisico Detectado (bio-01) ===');
  console.log(JSON.stringify(info, null, 2));
}

async function cmdEnroll(args: string[]) {
  const config = loadConfig();
  const employeeCode = getFlag(args, '--employee') ?? 'EMP-GER-001';
  const fullName = getFlag(args, '--name') ?? 'Valeria Mendoza (GG)';
  const bindSeedHash = hasFlag(args, '--bind-seed-hash');
  const explicitHash = getFlag(args, '--bind-hash');

  const scanner = new SecuGenHardwareDriver(config.helperExePath);
  const store = new BiometricSqliteStore(config.resolvedSqlitePath);

  try {
    console.log(`\n=== Enrolamiento Local en SecuGen Hamster Plus (${employeeCode} — ${fullName}) ===`);
    console.log('Regla de Oro: la plantilla cruda queda SOLO en SQLite local; por MQTT solo viaja template_hash SHA-256.\n');

    const captured = await scanner.captureEnroll(config.SCAN_TIMEOUT_MS, config.SCAN_MIN_QUALITY);

    let effectiveHash = captured.template_hash;
    if (explicitHash) {
      effectiveHash = Sha256TemplateHashSchema.parse(explicitHash);
    } else if (bindSeedHash) {
      const seedHash = `sha256:${crypto
        .createHash('sha256')
        .update('AUREA-BIO01-EMP-GER-001-DEMO-TEMPLATE')
        .digest('hex')}`;
      effectiveHash = Sha256TemplateHashSchema.parse(seedHash);
    }

    store.upsertIdentity({
      employee_code: employeeCode,
      full_name: fullName,
      template_b64: captured.template_b64,
      template_hash: effectiveHash,
      device_id: config.DEVICE_ID,
      enrolled_at: new Date().toISOString(),
    });

    console.log('\nEnrolamiento exitoso:');
    console.log(
      JSON.stringify(
        {
          employee_code: employeeCode,
          full_name: fullName,
          device_id: config.DEVICE_ID,
          model: captured.model,
          quality_1: captured.quality_1,
          quality_2: captured.quality_2,
          self_match_score: captured.self_match_score,
          confidence: captured.confidence,
          template_hash_redacted: redactHash(effectiveHash),
          hash_mode: explicitHash ? 'explicit_bound' : bindSeedHash ? 'seed_demo_bound' : 'hardware_sha256',
        },
        null,
        2,
      ),
    );
    console.log(
      '\nSiguiente paso (opcional): sincroniza este template_hash en el Backend Core con:\n  npm run bio:sync-backend -- --employee ' +
        employeeCode +
        ' --user-email gerencia@aureakakao.ec --admin-email admin@aureakakao.ec',
    );
  } finally {
    store.close();
  }
}

async function cmdList() {
  const config = loadConfig();
  const store = new BiometricSqliteStore(config.resolvedSqlitePath);
  try {
    const items = store.listIdentities().map((i) => ({
      employee_code: i.employee_code,
      full_name: i.full_name,
      device_id: i.device_id,
      template_hash: redactHash(i.template_hash),
      enrolled_at: i.enrolled_at,
    }));
    console.log(`\nIdentidades locales enroladas (${items.length}) | Cola offline pendiente: ${store.countOfflineEvents()}`);
    console.table(items);
  } finally {
    store.close();
  }
}

async function cmdVerifyLocal() {
  const config = loadConfig();
  const scanner = new SecuGenHardwareDriver(config.helperExePath);
  const store = new BiometricSqliteStore(config.resolvedSqlitePath);
  try {
    const enrolled = store.listIdentities();
    if (enrolled.length === 0) {
      console.log('No hay huellas enroladas en SQLite local. Ejecuta primero: npm run bio:enroll');
      return;
    }
    console.log(`\nColoca un dedo en el SecuGen Hamster Plus (comparando 1:N contra ${enrolled.length} identidad(es) local(es))...`);
    const res = await scanner.captureVerify(
      enrolled,
      config.SCAN_TIMEOUT_MS,
      config.SCAN_MIN_QUALITY,
      config.SECURITY_LEVEL,
    );
    console.log(
      JSON.stringify(
        {
          matched: res.matched,
          employee_code: res.employee_code,
          template_hash_redacted: redactHash(res.template_hash),
          confidence: res.confidence,
          raw_score: res.raw_score,
          image_quality: res.image_quality,
        },
        null,
        2,
      ),
    );
  } finally {
    store.close();
  }
}

async function cmdSyncBackend(args: string[]) {
  const config = loadConfig();
  const employeeCode = getFlag(args, '--employee') ?? 'EMP-GER-001';
  const userEmail = getFlag(args, '--user-email') ?? 'gerencia@aureakakao.ec';
  const adminEmail = getFlag(args, '--admin-email') ?? 'admin@aureakakao.ec';
  const adminPassword = getFlag(args, '--admin-password') ?? process.env.ADMIN_PASSWORD;

  const store = new BiometricSqliteStore(config.resolvedSqlitePath);
  try {
    const identity = store.findIdentity(employeeCode);
    if (!identity) {
      throw new Error(`No existe ${employeeCode} en SQLite local. Ejecuta primero npm run bio:enroll.`);
    }

    let password = adminPassword;
    if (!password) {
      const rl = readline.createInterface({ input, output });
      password = await rl.question(`Password de ${adminEmail} en ${config.BACKEND_API_URL}: `);
      rl.close();
    }

    const loginRes = await fetch(`${config.BACKEND_API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password }),
    });
    if (!loginRes.ok) {
      throw new Error(`Login admin fallo (${loginRes.status}): ${await loginRes.text()}`);
    }
    const { accessToken } = (await loginRes.json()) as { accessToken: string };

    const usersRes = await fetch(`${config.BACKEND_API_URL}/users`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!usersRes.ok) {
      throw new Error(`GET /users fallo (${usersRes.status})`);
    }
    const users = (await usersRes.json()) as Array<{ id: string; email: string }>;
    const targetUser = users.find((u) => u.email.toLowerCase() === userEmail.toLowerCase());
    if (!targetUser) {
      throw new Error(`Usuario ${userEmail} no encontrado en backend.`);
    }

    const bindRes = await fetch(`${config.BACKEND_API_URL}/users/${targetUser.id}/biometric`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        employeeCode: identity.employee_code,
        templateHash: identity.template_hash,
        deviceId: config.DEVICE_ID,
      }),
    });
    if (!bindRes.ok) {
      throw new Error(`POST /users/:id/biometric fallo (${bindRes.status}): ${await bindRes.text()}`);
    }

    console.log(
      `Sincronizado en Backend: ${userEmail} <-> ${identity.employee_code} (${redactHash(identity.template_hash)})`,
    );
  } finally {
    store.close();
  }
}

async function cmdStart(args: string[]) {
  const config = loadConfig();
  const offlineOnly = hasFlag(args, '--offline-only');
  const scanner = new SecuGenHardwareDriver(config.helperExePath);
  const store = new BiometricSqliteStore(config.resolvedSqlitePath);
  const bridge = new BiometricDeviceBridge(config, store, scanner);

  const hwInfo = await scanner.getInfo();
  console.log('\n================================================================');
  console.log(` KAKAO NEXUS — Puente Biometrico Fisico [${config.DEVICE_ID}]`);
  console.log(` Hardware : ${hwInfo.model} (S/N: ${hwInfo.serial_number}, ${hwInfo.image_dpi} DPI)`);
  console.log(` Sede     : ${config.SITE_ID} / ${config.WAREHOUSE_ID}`);
  console.log(` Enrolados: ${store.listIdentities().length} | Cola offline: ${store.countOfflineEvents()}`);
  console.log(` Modo MQTT: ${offlineOnly ? 'OFFLINE-ONLY (cola SQLite local)' : config.MQTT_BROKER_URL}`);
  console.log('================================================================');

  if (!offlineOnly) {
    await bridge.connectMqtt();
  }

  const rl = readline.createInterface({ input, output });
  const printHelp = () => {
    const st = bridge.getState();
    console.log(
      `\n[Estado] MQTT=${st.connected ? 'ONLINE' : 'OFFLINE'} | Modo=${st.mode} | approval_id=${st.activeApprovalId} | Fallos=${st.consecutiveFailures} | Cola=${st.offlineQueueCount}`,
    );
    console.log('Comandos: [s] Escanear huella real | [m] Alternar ACCESS/APPROVAL_SIGN | [a] Cambiar approval_id | [t] Evento TAMPER | [f] Reintentar cola | [x] Salir');
  };

  printHelp();

  let running = true;
  const cleanup = async () => {
    running = false;
    rl.close();
    await bridge.shutdown();
    store.close();
  };

  process.on('SIGINT', () => {
    void cleanup().finally(() => process.exit(0));
  });

  while (running) {
    let line: string;
    try {
      line = (await rl.question('\nbio-01> ')).trim().toLowerCase();
    } catch {
      break;
    }

    if (line === 'x' || line === 'exit' || line === 'quit') {
      await cleanup();
      break;
    } else if (line === 's' || line === 'scan' || line === '') {
      try {
        const outcome = await bridge.scanAndPublish();
        console.log('[bio-01] Resultado:', {
          event_type: outcome.payload.event_type,
          mode: outcome.payload.mode,
          employee_code: outcome.payload.employee_code || '(no reconocido)',
          template_hash: redactHash(outcome.payload.template_hash),
          confidence: outcome.payload.confidence,
          consecutive_failures: outcome.payload.consecutive_failures,
          approval_id: outcome.payload.approval_id,
          delivered: outcome.delivered,
          queueDepth: outcome.queueDepth,
          message_id: outcome.payload.message_id,
        });
      } catch (err) {
        console.error(`[bio-01] Error en captura: ${(err as Error).message}`);
      }
    } else if (line === 'm' || line === 'mode') {
      const next = bridge.getState().mode === 'ACCESS' ? 'APPROVAL_SIGN' : 'ACCESS';
      bridge.setMode(next);
    } else if (line.startsWith('a')) {
      const nextId = await rl.question('Nuevo approval_id (ej. APR-2027-0042): ');
      if (nextId.trim()) {
        bridge.setApprovalId(nextId.trim());
      }
    } else if (line === 't' || line === 'tamper') {
      const outcome = await bridge.emitTamperEvent();
      console.log('[bio-01] Evento TAMPER emitido:', {
        message_id: outcome.payload.message_id,
        delivered: outcome.delivered,
        queueDepth: outcome.queueDepth,
      });
    } else if (line === 'f' || line === 'flush') {
      const count = await bridge.flushOfflineQueue();
      console.log(`[bio-01] Eventos reenviados: ${count}`);
    } else {
      printHelp();
    }
  }
}

async function main() {
  const [, , subcommand = 'info', ...rest] = process.argv;
  switch (subcommand) {
    case 'info':
      await cmdInfo();
      break;
    case 'enroll':
      await cmdEnroll(rest);
      break;
    case 'list':
      await cmdList();
      break;
    case 'verify-local':
      await cmdVerifyLocal();
      break;
    case 'sync-backend':
      await cmdSyncBackend(rest);
      break;
    case 'start':
      await cmdStart(rest);
      break;
    default:
      console.error(`Subcomando desconocido: ${subcommand}. Usa: info | enroll | list | verify-local | sync-backend | start`);
      process.exit(2);
  }
}

main().catch((err) => {
  console.error(`[bio-01] Error fatal: ${(err as Error).message}`);
  process.exit(1);
});
