import { test, expect, request } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const required = name => {
  const value = process.env[name];
  if (!value) throw new Error('Falta variable QA: ' + name);
  return value;
};

function environment() {
  if (process.env.QA_DEMO_CONFIRMED !== 'YES') throw new Error('Solo ambiente QA aislado: confirmar autorización explícita.');
  const web = new URL(required('QA_WEB_URL'));
  const api = new URL(required('QA_API_URL'));
  for (const url of [web, api]) {
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
      throw new Error('URL QA inválida.');
    }
  }
  if (!api.pathname.replace(/\/$/, '').endsWith('/api/v1')) throw new Error('QA_API_URL debe finalizar en /api/v1.');
  return { web: web.href.replace(/\/$/, ''), api: api.href.replace(/\/$/, '') };
}

async function session(page, prefix) {
  const { web, api } = environment();
  const email = required(prefix + '_EMAIL');
  const password = required(prefix + '_PASSWORD');
  // API con la misma identidad de demo; no registrar tokens/contraseñas.
  const client = await request.newContext({ baseURL: api + '/' });
  try {
    const login = await client.post('auth/login', { data: { email, password } });
    expect(login.ok(), 'Login API').toBeTruthy();
    const { accessToken } = await login.json();
    expect(Boolean(accessToken)).toBeTruthy();
    const headers = { Authorization: 'Bearer ' + accessToken };
    async function get(path) {
      const res = await client.get(path, { headers });
      expect(res.ok(), 'GET ' + path).toBeTruthy();
      return res.json();
    }
    const me = await get('users/me');
    await page.goto(web + '/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect.poll(() => new URL(page.url()).pathname).not.toBe('/login');
    return { web, api, client, get, me };
  } catch (err) {
    await client.dispose();
    throw err;
  }
}

async function stock(ctx, qr, warehouse) {
  const batch = await ctx.get('erp/batches/' + encodeURIComponent(qr));
  const st = batch.inventoryStocks.find(x => x.warehouseId === warehouse);
  expect(Boolean(st), 'Stock fixture').toBeTruthy();
  const qty = Number(st.qtyOnHand);
  expect(Number.isFinite(qty)).toBe(true);
  return { batch, qty, warehouse: st.warehouse };
}

// Current labels lack htmlFor in baseline. Scope sibling fields to sale form.
function control(form, title, tag) {
  return form.getByText(title, { exact: true }).locator('..').locator(tag);
}

async function submitSale(page, ctx, f, expected) {
  await page.goto(ctx.web + '/erp');
  await page.getByText('Nueva Venta', { exact: true }).click();
  const form = page.locator('form').filter({ has: page.getByText('Emitir venta', { exact: true }) });
  const site = control(form, 'Sede', 'select');
  if (await site.isDisabled()) await expect(site).toHaveValue(f.site);
  else await site.selectOption(f.site);
  await control(form, 'Cliente (código o ID)', 'input').fill(f.customer);
  await control(form, 'Bóveda origen', 'select').selectOption(f.warehouse);
  await control(form, 'Lote QR', 'input').fill(f.qr);
  await control(form, 'Cantidad', 'input').fill('1');
  await control(form, 'Idempotency-Key', 'input').fill(randomUUID());
  const pending = page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).origin === new URL(ctx.api).origin && new URL(r.url()).pathname === new URL(ctx.api + '/erp/sales').pathname);
  await form.getByRole('button', { name: 'Emitir venta', exact: true }).click();
  const res = await pending;
  expect(res.status(), 'HTTP venta').toBe(expected);
  return res;
}

function fixture(prefix) {
  return { qr: required(prefix + '_QR'), warehouse: required(prefix + '_WAREHOUSE'), site: required(prefix + '_SITE'), customer: required(prefix + '_CUSTOMER') };
}
function assertSaleScope(ctx, f) {
  expect(['GERENTE_SEDE', 'VENDEDOR_CRM'].includes(ctx.me.role)).toBeTruthy();
  expect(ctx.me.siteId).toBe(f.site);
}

test('QA-01: venta web, stock y kardex', async ({ page }) => {
  const f = fixture('QA_SALE');
  const ctx = await session(page, 'QA_SELLER');
  try {
    assertSaleScope(ctx, f);
    const before = await stock(ctx, f.qr, f.warehouse);
    expect(before.batch.status).toBe('DISPONIBLE');
    expect(before.warehouse.dispatchBlocked).toBe(false);
    expect(before.qty).toBeGreaterThanOrEqual(1);
    if (process.env.QA_SALE_EXPECTED_INITIAL_QTY) expect(before.qty).toBe(Number(process.env.QA_SALE_EXPECTED_INITIAL_QTY));
    const res = await submitSale(page, ctx, f, 201);
    const order = await res.json();
    expect(Boolean(order.orderNumber)).toBeTruthy();
    await expect.poll(async () => (await stock(ctx, f.qr, f.warehouse)).qty).toBe(before.qty - 1);
    const detail = await ctx.get('erp/batches/' + encodeURIComponent(f.qr));
    expect(detail.stockMovements.some(m => m.warehouseId === f.warehouse && m.referenceId === order.id && Number(m.qtyDelta) === -1), 'Movimiento ligado a venta').toBe(true);
    await expect(page.getByText('Orden: ' + order.orderNumber, { exact: true })).toBeVisible();
  } finally { await ctx.client.dispose(); }
});

test('QA-02: excursión MQTT, cuarentena ERP y bloqueo venta', async ({ page }) => {
  const f = fixture('QA_CLIMATE');
  expect(f.qr !== process.env.QA_SALE_QR, 'Usar lote separado de venta').toBeTruthy();
  // Optional separate seller for the climate fixture; the previous GYE demo
  // needed an explicitly authorized, non-site-bound general manager.
  const prefix = process.env.QA_CLIMATE_SELLER_EMAIL || process.env.QA_CLIMATE_SELLER_PASSWORD
    ? 'QA_CLIMATE_SELLER' : 'QA_SELLER';
  const ctx = await session(page, prefix);
  try {
    if (ctx.me.role === 'GERENTE_GENERAL' && ctx.me.siteId == null) {
      expect(process.env.QA_CLIMATE_GLOBAL_MANAGER, 'Global manager must be explicitly authorized for this demo').toBe('YES');
    } else {
      assertSaleScope(ctx, f);
    }
    const before = await stock(ctx, f.qr, f.warehouse);
    expect(before.warehouse.siteId, 'Warehouse matches the authorized fixture site').toBe(f.site);
    expect(before.batch.status).toBe('DISPONIBLE');
    expect(before.warehouse.dispatchBlocked).toBe(false);
    expect(before.qty).toBeGreaterThanOrEqual(1);
    await page.goto(ctx.web + '/erp');
    await page.getByText('Lotes QR y Stock', { exact: false }).first().click();
    console.log('QA-02 LISTO: Auto 1, emitir excursión MQTT real del fixture autorizado ahora.');
    await expect.poll(async () => (await stock(ctx, f.qr, f.warehouse)).batch.status, { timeout: 150_000, intervals: [2000] }).toBe('CUARENTENA_CALIDAD');
    await page.reload();
    await page.getByText('Lotes QR y Stock', { exact: false }).first().click();
    await expect(page.getByRole('row').filter({ hasText: f.qr }).getByText('CUARENTENA_CALIDAD', { exact: true })).toBeVisible();
    const denied = await submitSale(page, ctx, f, 409);
    const rejected = await denied.json();
    // Do not count a conflict caused by another validation as a quarantine PASS.
    expect(JSON.stringify(rejected).includes('CUARENTENA_CALIDAD'), 'Conflict must explicitly identify quarantine').toBe(true);
    await expect(page.getByText('Venta rechazada', { exact: true })).toBeVisible();
    const after = await stock(ctx, f.qr, f.warehouse);
    expect(after.batch.status).toBe('CUARENTENA_CALIDAD');
    expect(after.qty).toBe(before.qty);
    expect(after.batch.stockMovements.map(m => m.id).sort(), 'No new movement on denied sale')
      .toEqual(before.batch.stockMovements.map(m => m.id).sort());
    console.log('Adjuntar evidencia MQTT, alerta, sugerencia SCM y trace_id para cierre del escenario.');
  } finally { await ctx.client.dispose(); }
});

test('QA-03: OC crítica pendiente y aprobación con huella física', async ({ page }) => {
  const code = required('QA_BIO_APPROVAL_CODE');
  const ctx = await session(page, 'QA_MANAGER');
  try {
    const path = 'approvals/' + encodeURIComponent(code);
    const before = await ctx.get(path);
    expect(before.status).toBe('PENDIENTE');
    expect(Number(before.amountUsd)).toBeGreaterThan(2000);
    expect(before.approvalType).toBe('ORDEN_COMPRA');
    expect(['GERENTE_SEDE', 'GERENTE_GENERAL'].includes(ctx.me.role)).toBe(true);
    if (ctx.me.siteId != null) expect(before.siteId).toBe(ctx.me.siteId);
    expect(before.requestedBy).not.toBe(ctx.me.id);
    expect(before.entityType).toBe('purchase_orders');
    expect(Boolean(before.entityId)).toBe(true);
    const purchaseOrder = async () => {
      const orders = await ctx.get('scm/purchase-orders');
      expect(Array.isArray(orders), 'SCM order list').toBe(true);
      const po = orders.find(x => x.id === before.entityId);
      expect(Boolean(po), 'Approval refers to an existing purchase order').toBe(true);
      expect(po.siteId).toBe(before.siteId);
      return po;
    };
    const poBefore = await purchaseOrder();
    expect(poBefore.status).toBe('PENDIENTE_APROBACION');
    expect(Number(poBefore.totalAmount)).toBeGreaterThan(2000);
    await page.goto(ctx.web + '/approvals');
    const card = () => page.getByText(code, { exact: true }).locator('xpath=ancestor::div[contains(@class,"rounded-sm")][1]');
    await expect(card().getByText('PENDIENTE', { exact: true })).toBeVisible();
    console.log('QA-03 LISTO: Auto 1, firmar solicitud indicada con lector físico autorizado ahora.');
    await expect.poll(async () => (await ctx.get(path)).status, { timeout: 150_000, intervals: [2000] }).toBe('APROBADA');
    const after = await ctx.get(path);
    expect(after.verificationMethod).toBe('BIOMETRIC_PHYSICAL');
    expect(after.decidedBy).toBe(ctx.me.id);
    expect(after.decidedBy).not.toBe(before.requestedBy);
    expect(after.entityId).toBe(poBefore.id);
    await expect.poll(async () => (await purchaseOrder()).status).toBe('APROBADA');
    await page.reload();
    await expect(card().getByText('APROBADA (HUELLA VERIFICADA)', { exact: true })).toBeVisible();
    console.log('Adjuntar evento físico y auditoría; estado API por sí solo no demuestra origen físico.');
  } finally { await ctx.client.dispose(); }
});
