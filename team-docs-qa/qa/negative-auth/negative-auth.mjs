// Node.js 24. Solo ambiente y recursos demo autorizados.
import { writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const need = (name) => {
  const value = process.env[name];
  if (!value) throw new Error('Falta variable ' + name);
  return value;
};
if (process.env.QA_TEST_CONFIRM !== 'FIXTURE_DEMO_AUTORIZADO') {
  throw new Error('Ejecución bloqueada: requiere ambiente demo autorizado.');
}
const base = need('QA_API_BASE').replace(/\/$/, '');
if (!/^https?:\/\//.test(base) || !base.endsWith('/api/v1')) throw new Error('QA_API_BASE debe terminar en /api/v1');
const uioToken = need('QA_UIO_TOKEN');
const auditorToken = need('QA_AUDITOR_TOKEN');
const creatorToken = need('QA_CREATOR_TOKEN');
const approvalId = need('QA_APPROVAL_ID');
const runId = randomUUID();
const rows = [];
async function request(method, path, token, body) {
  const res = await fetch(base + path, {
    method,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  let data;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, traceId: res.headers.get('x-trace-id'), data };
}
async function profile(token, role, site) {
  const r = await request('GET', '/users/me', token);
  if (r.status !== 200 || r.data?.role !== role || (site && r.data?.siteId !== site)) {
    throw new Error('Cuenta demo no corresponde al rol/sede requerido: ' + role);
  }
  return r.data;
}
function record(id, expected, result, extra = {}) {
  const pass = result.status === expected && extra.postcondition !== false;
  rows.push({ id, expectedStatus: expected, actualStatus: result.status, traceId: result.traceId, result: pass ? 'PASS' : 'FAIL', ...extra });
  console.log(id, pass ? 'PASS' : 'FAIL', 'HTTP', result.status);
}

await profile(uioToken, 'GERENTE_SEDE', 'SEDE-UIO');
await profile(auditorToken, 'AUDITOR');
const creator = await profile(creatorToken, 'GERENTE_SEDE', 'SEDE-MCH');
const approvalPath = '/approvals/' + encodeURIComponent(approvalId);
const before = await request('GET', approvalPath, creatorToken);
if (before.status !== 200 || before.data?.requestedBy !== creator.id || before.data?.status !== 'PENDIENTE') {
  throw new Error('La aprobación demo debe estar pendiente y pertenecer al creador autenticado.');
}
record('QA-05-CROSS-SEDE', 403, await request('GET', '/dashboard/kpis?site_id=SEDE-MCH', uioToken));
record('QA-08-AI-TOOL-CROSS-SEDE', 403, await request('GET', '/ai-tools/kpis?site_id=SEDE-MCH', uioToken));
// En caso de regresión, solo se podría crear un producto explícitamente demo, nunca real.
const sku = 'QA-' + runId;
record('QA-06-AUDITOR-POST', 403, await request('POST', '/erp/products', auditorToken, {
  sku, name: 'PRODUCTO DEMO QA', category: 'QA_TEST', unitCostUsd: 1, unitPriceUsd: 1,
}));
const decision = await request('POST', approvalPath + '/decide', creatorToken, { decision: 'APROBADA', verificationMethod: 'WEB', decisionNote: 'Prueba SoD en fixture QA' });
const after = await request('GET', approvalPath, creatorToken);
record('QA-07-SOD', 403, decision, {
  postcondition: after.status === 200 && after.data?.status === 'PENDIENTE',
});
const report = { runId, timestamp: new Date().toISOString(), commit: process.env.QA_COMMIT || 'NO_INFORMADO', results: rows, failed: rows.filter(x => x.result === 'FAIL').length };
// No se vuelcan payloads, tokens, IPs, datos personales ni perfiles.
await writeFile('negative-auth-' + runId + '.json', JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
if (report.failed) process.exitCode = 1;
