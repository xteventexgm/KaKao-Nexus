import http from 'k6/http';
import { check } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

// Ejecutar solo contra ambiente de pruebas autorizado, con fixture reservado.
const required = (name) => {
  const value = __ENV[name];
  if (!value) throw new Error('Falta variable ' + name);
  return value;
};
if (__ENV.QA_TEST_CONFIRM !== 'FIXTURE_DEMO_AUTORIZADO') {
  throw new Error('Bloqueado: requiere confirmación explícita de ambiente y fixture demo.');
}
const base = required('QA_API_BASE').replace(/\/$/, '');
if (!/^https?:\/\//.test(base) || !base.endsWith('/api/v1')) throw new Error('QA_API_BASE debe incluir /api/v1');
const token = required('QA_TOKEN');
const siteId = required('QA_SITE_ID');
const warehouseId = required('QA_WAREHOUSE_ID');
const batchQr = required('QA_BATCH_QR');
const customerId = required('QA_CUSTOMER_ID');
const runId = required('QA_RUN_ID');
if (!/^[A-Za-z0-9_-]{6,60}$/.test(runId)) throw new Error('QA_RUN_ID debe ser único, 6-60 caracteres alfanuméricos, guion o guion bajo.');

const attempts = new Counter('sale_attempts');
const created = new Counter('sales_201');
const conflict = new Counter('sales_409');
const unexpected = new Counter('sales_unexpected');
const stockConflict = new Counter('stock_conflicts');
const finalStock = new Rate('final_stock_zero');
const saleLatency = new Trend('sale_latency_ms', true);

export const options = {
  scenarios: {
    concurrent_sales: {
      executor: 'per-vu-iterations',
      vus: 30,
      iterations: 1,
      maxDuration: '90s',
    },
  },
  thresholds: {
    sale_attempts: ['count==30'],
    sales_201: ['count==5'],
    sales_409: ['count==25'],
    stock_conflicts: ['count==25'],
    sales_unexpected: ['count==0'],
    final_stock_zero: ['rate==1'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};
function headers(extra = {}) {
  return { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...extra };
}
function readStock() {
  const res = http.get(base + '/erp/batches/' + encodeURIComponent(batchQr), { headers: headers(), tags: { operation: 'stock_read' } });
  if (res.status !== 200) throw new Error('Consulta fixture HTTP ' + res.status);
  const batch = res.json();
  const stock = batch.inventoryStocks && batch.inventoryStocks.find(s => s.warehouseId === warehouseId);
  if (!stock || !stock.warehouse || stock.warehouse.siteId !== siteId) throw new Error('Fixture no coincide con bodega/sede.');
  const qty = Number(stock.qtyOnHand);
  if (!Number.isFinite(qty)) throw new Error('No se pudo interpretar stock.');
  return { qty, status: batch.status, blocked: stock.warehouse.dispatchBlocked };
}
export function setup() {
  const me = http.get(base + '/users/me', { headers: headers(), tags: { operation: 'auth_preflight' } });
  if (me.status !== 200) throw new Error('Token inválido para ambiente QA.');
  const user = me.json();
  if (!['VENDEDOR_CRM', 'GERENTE_SEDE'].includes(user.role) || user.siteId !== siteId) {
    throw new Error('Usar rol demo vendedor/gerente de la sede del fixture.');
  }
  const stock = readStock();
  if (stock.qty !== 5 || stock.status !== 'DISPONIBLE' || stock.blocked !== false) {
    throw new Error('Fixture no apto: requiere 5 unidades en lote disponible y bodega desbloqueada.');
  }
  console.log('Preflight correcto: stock inicial 5; lanzamiento de 30 VU de una iteración.');
}
export default function () {
  const res = http.post(base + '/erp/sales', JSON.stringify({
    siteId, customerId, items: [{ warehouseId, batchId: batchQr, qty: 1 }],
  }), {
    headers: headers({ 'Idempotency-Key': 'qa-' + runId + '-' + __VU + '-' + __ITER }),
    tags: { operation: 'concurrent_sale' },
    responseCallback: http.expectedStatuses(201, 409),
  });
  attempts.add(1);
  saleLatency.add(res.timings.duration);
  created.add(res.status === 201 ? 1 : 0);
  conflict.add(res.status === 409 ? 1 : 0);
  let stockReason = false;
  if (res.status === 409) {
    try { stockReason = /stock insuficiente/i.test(String(res.json('message'))); } catch (_) {}
  }
  stockConflict.add(stockReason ? 1 : 0);
  unexpected.add([201, 409].includes(res.status) ? 0 : 1);
  check(res, { 'venta o conflicto esperados': r => [201, 409].includes(r.status) });
}
export function teardown() {
  const stock = readStock();
  finalStock.add(stock.qty === 0);
  console.log('Stock final: ' + stock.qty);
  if (stock.qty !== 0) throw new Error('Stock final distinto de 0.');
}
