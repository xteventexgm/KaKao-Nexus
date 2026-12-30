'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QrCode, RefreshCw, Repeat2, Unlock } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-provider';
import {
  createAdjustment,
  createBatch,
  createProduct,
  createSaleWithMeta,
  fetchBatches,
  fetchInvoices,
  fetchKardex,
  fetchProducts,
  fetchSalesOrders,
  requestBatchRelease,
} from '@/lib/api/erp';
import { fetchCustomers } from '@/lib/api/domain';
import { ApiError, createUuid } from '@/lib/api/client';
import {
  canAdjustInventory,
  canCreateSale,
  canMutateCrm,
  canRequestQuarantineRelease,
  isReadOnlyAuditor,
} from '@/lib/rbac/permissions';
import { useToast } from '@/components/ui/toast';
import { Badge, Button, PageHeading, Panel, PanelHeader } from '@/components/ui/primitives';
import { EmptyState, Modal, Skeleton, TabsNav } from '@/components/ui/overlays';
import type { SiteId } from '@/types/api';

type ErpTab = 'products' | 'batches' | 'sale' | 'adjust' | 'kardex' | 'orders';

const PRODUCT_IMG: Record<string, string> = {
  'CAC-ARR-001': '/assets/images/product-cac-arr-001.png',
  'CAC-COB-070': '/assets/images/product-cac-cob-070.png',
  'CAC-NIB-001': '/assets/images/product-cac-nib-001.png',
  'CAC-BAR-075': '/assets/images/product-cac-bar-075.png',
};

export function ErpView() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const readOnly = isReadOnlyAuditor(user?.role);
  const canSell = !readOnly && canCreateSale(user?.role);
  const canAdjust = !readOnly && canAdjustInventory(user?.role);
  const canReqRelease = !readOnly && canRequestQuarantineRelease(user?.role);
  const canReadSalesAndCrm = user?.role !== 'OPERADOR_BODEGA';
  const canCreateProd =
    !readOnly &&
    (user?.role === 'SUPER_ADMIN' || user?.role === 'GERENTE_GENERAL' || user?.role === 'GERENTE_SEDE');

  const [tab, setTab] = useState<ErpTab>('batches');
  const [releaseQr, setReleaseQr] = useState<string | null>(null);
  const [releaseReason, setReleaseReason] = useState('Inspección de calidad aprobada: lote apto para despacho');

  // Sale state
  const [saleSiteId, setSaleSiteId] = useState<SiteId>(user?.siteId ?? 'SEDE-MCH');
  const [saleCustomer, setSaleCustomer] = useState('CLI-B2B-001');
  const [saleWarehouse, setSaleWarehouse] = useState('BOD-MCH-A');
  const [saleBatch, setSaleBatch] = useState('QR-DEMO-CONC-001');
  const [saleQty, setSaleQty] = useState(1);
  const [idempKey, setIdempKey] = useState(() => createUuid());
  const [lastSaleResult, setLastSaleResult] = useState<{
    orderNumber: string;
    replayed: boolean;
    status: number;
    traceId: string;
    key: string;
  } | null>(null);

  // Adjustment state
  const [adjWarehouse, setAdjWarehouse] = useState('BOD-MCH-A');
  const [adjBatch, setAdjBatch] = useState('QR-DEMO-CONC-001');
  const [adjDelta, setAdjDelta] = useState(-1);
  const [adjReason, setAdjReason] = useState('Merma detectada en inspección de bóveda');

  // Kardex filters
  const [kWh, setKWh] = useState('');
  const [kBatch, setKBatch] = useState('');

  // Quick product form
  const [prodSku, setProdSku] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodCat, setProdCat] = useState('DERIVADOS');
  const [prodCost, setProdCost] = useState(5.5);
  const [prodPrice, setProdPrice] = useState(10.5);

  // Quick batch form
  const [batchProdId, setBatchProdId] = useState('');
  const [batchQr, setBatchQr] = useState('');
  const [batchFarm, setBatchFarm] = useState('Finca Santa Rosa — El Oro');
  const [batchHarvest, setBatchHarvest] = useState('2026-12-01');

  const productsQuery = useQuery({ queryKey: ['erp-products'], queryFn: fetchProducts });
  const batchesQuery = useQuery({ queryKey: ['erp-batches'], queryFn: fetchBatches });
  const kardexQuery = useQuery({
    queryKey: ['erp-kardex', kWh, kBatch],
    queryFn: () =>
      fetchKardex({
        warehouse_id: kWh || undefined,
        batch_id: kBatch || undefined,
        limit: 50,
      }),
    enabled: tab === 'kardex',
  });
  const salesQuery = useQuery({
    queryKey: ['erp-sales'],
    queryFn: fetchSalesOrders,
    enabled: canReadSalesAndCrm && tab === 'orders',
  });
  const invoicesQuery = useQuery({
    queryKey: ['erp-invoices'],
    queryFn: fetchInvoices,
    enabled: canReadSalesAndCrm && tab === 'orders',
  });
  const customersQuery = useQuery({
    queryKey: ['crm-customers'],
    queryFn: fetchCustomers,
    enabled: canReadSalesAndCrm && canMutateCrm(user?.role) && tab === 'sale',
  });

  const saleMutation = useMutation({
    mutationFn: (key: string) =>
      createSaleWithMeta(
        {
          siteId: user?.siteId ?? saleSiteId,
          customerId: saleCustomer,
          items: [{ warehouseId: saleWarehouse, batchId: saleBatch, qty: Number(saleQty) }],
        },
        key,
      ),
    onSuccess: (res, key) => {
      setLastSaleResult({
        orderNumber: res.data.orderNumber,
        replayed: res.replayed,
        status: res.status,
        traceId: res.traceId,
        key,
      });
      pushToast({
        tone: res.replayed ? 'info' : 'success',
        title: res.replayed
          ? `Replay idempotente: ${res.data.orderNumber}`
          : `Venta emitida: ${res.data.orderNumber}`,
        description: res.replayed
          ? 'Petición repetida detectada — no se duplicó el descuento en kardex.'
          : `Total USD ${Number(res.data.totalAmount).toFixed(2)} — facturación en proceso automático.`,
        traceId: res.traceId,
      });
      void queryClient.invalidateQueries({ queryKey: ['erp-batches'] });
      void queryClient.invalidateQueries({ queryKey: ['erp-kardex'] });
      void queryClient.invalidateQueries({ queryKey: ['erp-sales'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Venta rechazada',
        description: err instanceof ApiError ? err.message : 'Error inesperado',
        traceId: err instanceof ApiError ? err.trace_id : undefined,
      });
    },
  });

  const adjustMutation = useMutation({
    mutationFn: () =>
      createAdjustment({
        warehouseId: adjWarehouse,
        batchId: adjBatch,
        qtyDelta: Number(adjDelta),
        reason: adjReason,
      }),
    onSuccess: (res) => {
      pushToast({
        tone: res.status === 'PENDIENTE_APROBACION' ? 'warning' : 'success',
        title:
          res.status === 'PENDIENTE_APROBACION'
            ? `Merma > 5% enviada a aprobación (${res.approvalRequest?.approvalCode ?? 'SoD'})`
            : `Ajuste aplicado (saldo: ${res.balanceAfter})`,
      });
      void queryClient.invalidateQueries({ queryKey: ['erp-batches'] });
      void queryClient.invalidateQueries({ queryKey: ['erp-kardex'] });
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Ajuste rechazado',
        description: err instanceof ApiError ? err.message : 'Error inesperado',
        traceId: err instanceof ApiError ? err.trace_id : undefined,
      });
    },
  });

  const productMutation = useMutation({
    mutationFn: () =>
      createProduct({
        sku: prodSku,
        name: prodName,
        category: prodCat,
        unitCostUsd: Number(prodCost),
        unitPriceUsd: Number(prodPrice),
      }),
    onSuccess: () => {
      pushToast({ tone: 'success', title: 'Producto registrado en catálogo' });
      setProdSku('');
      setProdName('');
      void queryClient.invalidateQueries({ queryKey: ['erp-products'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Error creando producto',
        description: err instanceof ApiError ? err.message : 'Error inesperado',
      });
    },
  });

  const batchMutation = useMutation({
    mutationFn: () =>
      createBatch({
        productId: batchProdId || productsQuery.data?.[0]?.id || '',
        qrCode: batchQr,
        originFarm: batchFarm,
        harvestDate: batchHarvest,
      }),
    onSuccess: (b) => {
      pushToast({ tone: 'success', title: `Lote ${b.qrCode} creado` });
      setBatchQr('');
      void queryClient.invalidateQueries({ queryKey: ['erp-batches'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Error creando lote',
        description: err instanceof ApiError ? err.message : 'Error inesperado',
      });
    },
  });

  const releaseMutation = useMutation({
    mutationFn: ({ qr, reason }: { qr: string; reason: string }) => requestBatchRelease(qr, reason),
    onSuccess: (approval) => {
      pushToast({
        tone: 'success',
        title: `Liberación solicitada: ${approval.approvalCode}`,
        description: 'Enviada a Aprobaciones para revisión gerencial o biométrica.',
      });
      setReleaseQr(null);
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['erp-batches'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'No se pudo solicitar la liberación',
        description: err instanceof ApiError ? err.message : 'Error inesperado',
        traceId: err instanceof ApiError ? err.trace_id : undefined,
      });
    },
  });

  const availableTabs: Array<{ id: ErpTab; label: string; count?: number }> = [
    { id: 'products', label: 'Catálogo', count: productsQuery.data?.length },
    { id: 'batches', label: 'Lotes QR y Stock', count: batchesQuery.data?.length },
    ...(canSell ? [{ id: 'sale' as ErpTab, label: 'Nueva Venta' }] : []),
    ...(canAdjust ? [{ id: 'adjust' as ErpTab, label: 'Ajustes / Merma' }] : []),
    { id: 'kardex', label: 'Kardex Inmutable' },
    ...(canReadSalesAndCrm ? [{ id: 'orders' as ErpTab, label: 'Ventas y Facturas' }] : []),
  ];

  return (
    <div className="space-y-4">
      <PageHeading
        title="ERP Multi-Sede"
        subtitle="Catálogo de cacao fino, lotes trazables con código QR, ventas protegidas contra duplicados y kardex inmutable."
      />

      <TabsNav tabs={availableTabs} active={tab} onChange={setTab} />

      {/* Productos */}
      {tab === 'products' ? (
        <div className="space-y-5">
          {productsQuery.isLoading ? (
            <Skeleton className="h-44" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(productsQuery.data ?? []).map((p) => (
                <Panel key={p.id} className="overflow-hidden">
                  <div className="aspect-square w-full bg-[#120D0A] border-b border-[var(--border-hairline)] overflow-hidden">
                    <img
                      src={PRODUCT_IMG[p.sku] ?? '/assets/images/product-cac-arr-001.png'}
                      alt={p.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-telemetry text-[11px] text-[var(--accent-aurea)]">{p.sku}</span>
                      <Badge mono>{p.unit}</Badge>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-[var(--ink-parchment)] leading-snug">
                      {p.name}
                    </h3>
                    <div className="mt-3 flex items-center justify-between text-xs border-t border-[var(--border-hairline)] pt-2.5">
                      <span className="text-[var(--ink-ash)]">
                        Costo: <span className="font-telemetry">${Number(p.unitCostUsd).toFixed(2)}</span>
                      </span>
                      <span className="text-[var(--status-optimal)] font-semibold font-telemetry">
                        PVP ${Number(p.unitPriceUsd).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </Panel>
              ))}
            </div>
          )}

          {canCreateProd ? (
            <Panel>
              <PanelHeader title="Registrar nuevo producto" />
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  productMutation.mutate();
                }}
                className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-6 items-end"
              >
                <input
                  required
                  value={prodSku}
                  onChange={(e) => setProdSku(e.target.value)}
                  placeholder="SKU (ej. CAC-POW-001)"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs"
                />
                <input
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="Nombre del producto"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs lg:col-span-2"
                />
                <input
                  required
                  value={prodCat}
                  onChange={(e) => setProdCat(e.target.value)}
                  placeholder="Categoría"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs"
                />
                <div className="flex gap-2">
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={prodCost}
                    onChange={(e) => setProdCost(Number(e.target.value))}
                    placeholder="Costo"
                    className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs font-telemetry"
                  />
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={prodPrice}
                    onChange={(e) => setProdPrice(Number(e.target.value))}
                    placeholder="Precio"
                    className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs font-telemetry"
                  />
                </div>
                <Button type="submit" variant="primary" size="sm" disabled={productMutation.isPending}>
                  Crear producto
                </Button>
              </form>
            </Panel>
          ) : null}
        </div>
      ) : null}

      {/* Lotes QR */}
      {tab === 'batches' ? (
        <div className="space-y-5">
          <Panel className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
                <tr>
                  <th className="px-4 py-3 font-medium">Código QR</th>
                  <th className="px-4 py-3 font-medium">Producto</th>
                  <th className="px-4 py-3 font-medium">Finca Origen</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                  <th className="px-4 py-3 font-medium">Stock por Bóveda</th>
                  <th className="px-4 py-3 font-medium text-right">Certificado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {(batchesQuery.data ?? []).map((b) => (
                  <tr key={b.id} className="hover:bg-[var(--surface-elevated)]/40">
                    <td className="px-4 py-3 font-telemetry font-semibold text-[var(--accent-aurea)]">
                      {b.qrCode}
                    </td>
                    <td className="px-4 py-3 text-[var(--ink-parchment)]">{b.product?.name ?? b.productId}</td>
                    <td className="px-4 py-3 text-[var(--ink-ash)]">{b.originFarm}</td>
                    <td className="px-4 py-3">
                      <Badge tone={b.status === 'DISPONIBLE' ? 'optimal' : 'critical'} mono>
                        {b.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {b.inventoryStocks.map((st) => (
                          <Badge key={st.id} mono>
                            {st.warehouseId}: {Number(st.qtyOnHand)}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {b.status === 'CUARENTENA_CALIDAD' && canReqRelease ? (
                          <Button
                            size="sm"
                            variant="optimal"
                            onClick={() => {
                              setReleaseQr(b.qrCode);
                              setReleaseReason('Inspección de calidad aprobada: lote apto para despacho');
                            }}
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            Solicitar liberación
                          </Button>
                        ) : null}
                        <Link href={`/batches/${encodeURIComponent(b.qrCode)}`}>
                          <Button size="sm" variant="secondary">
                            <QrCode className="h-3.5 w-3.5" />
                            Ver QR
                          </Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          {canAdjust ? (
            <Panel>
              <PanelHeader title="Registrar nuevo lote con QR" />
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  batchMutation.mutate();
                }}
                className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5 items-end"
              >
                <select
                  value={batchProdId || productsQuery.data?.[0]?.id || ''}
                  onChange={(e) => setBatchProdId(e.target.value)}
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs"
                >
                  {(productsQuery.data ?? []).map((p) => (
                    <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>
                  ))}
                </select>
                <input
                  required
                  value={batchQr}
                  onChange={(e) => setBatchQr(e.target.value)}
                  placeholder="QR-MCH-2027-010"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
                />
                <input
                  required
                  value={batchFarm}
                  onChange={(e) => setBatchFarm(e.target.value)}
                  placeholder="Finca origen"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs"
                />
                <input
                  required
                  type="date"
                  value={batchHarvest}
                  onChange={(e) => setBatchHarvest(e.target.value)}
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
                />
                <Button type="submit" variant="primary" size="sm" disabled={batchMutation.isPending}>
                  Crear lote
                </Button>
              </form>
            </Panel>
          ) : null}
        </div>
      ) : null}

      {/* Nueva Venta Idempotente */}
      {tab === 'sale' && canSell ? (
        <Panel>
          <PanelHeader
            title="Emitir venta transaccional idempotente"
            description="Envía header obligatorio Idempotency-Key. Puedes reenviar la misma key para verificar X-Idempotency-Replayed: true."
          />
          <div className="grid gap-5 p-5 lg:grid-cols-[1.2fr_0.8fr]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saleMutation.mutate(idempKey);
              }}
              className="space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[var(--ink-ash)] mb-1">Sede</label>
                  <select
                    disabled={Boolean(user?.siteId)}
                    value={user?.siteId ?? saleSiteId}
                    onChange={(e) => setSaleSiteId(e.target.value as SiteId)}
                    className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs"
                  >
                    <option value="SEDE-MCH">SEDE-MCH</option>
                    <option value="SEDE-GYE">SEDE-GYE</option>
                    <option value="SEDE-UIO">SEDE-UIO</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[var(--ink-ash)] mb-1">Cliente (código o ID)</label>
                  <input
                    required
                    list="crm-cust-list"
                    value={saleCustomer}
                    onChange={(e) => setSaleCustomer(e.target.value)}
                    className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
                  />
                  <datalist id="crm-cust-list">
                    {(customersQuery.data ?? []).map((c) => (
                      <option key={c.id} value={c.code}>{c.name}</option>
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs text-[var(--ink-ash)] mb-1">Bóveda origen</label>
                  <select
                    value={saleWarehouse}
                    onChange={(e) => setSaleWarehouse(e.target.value)}
                    className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
                  >
                    <option value="BOD-MCH-A">BOD-MCH-A</option>
                    <option value="BOD-MCH-B">BOD-MCH-B</option>
                    <option value="BOD-GYE-PT">BOD-GYE-PT</option>
                    <option value="BOD-UIO-BQ">BOD-UIO-BQ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[var(--ink-ash)] mb-1">Lote QR</label>
                  <input
                    required
                    value={saleBatch}
                    onChange={(e) => setSaleBatch(e.target.value)}
                    className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[var(--ink-ash)] mb-1">Cantidad</label>
                  <input
                    required
                    type="number"
                    min={1}
                    step={1}
                    value={saleQty}
                    onChange={(e) => setSaleQty(Number(e.target.value))}
                    className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--ink-ash)] mb-1">Idempotency-Key</label>
                  <div className="flex gap-1.5">
                    <input
                      required
                      value={idempKey}
                      onChange={(e) => setIdempKey(e.target.value)}
                      className="h-9 flex-1 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2.5 text-[11px] font-telemetry"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setIdempKey(createUuid())}
                      title="Generar nueva key"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="primary" disabled={saleMutation.isPending}>
                  {saleMutation.isPending ? 'Procesando venta...' : 'Emitir venta'}
                </Button>
                <Button
                  variant="secondary"
                  disabled={!lastSaleResult || saleMutation.isPending}
                  onClick={() => {
                    if (lastSaleResult) saleMutation.mutate(lastSaleResult.key);
                  }}
                >
                  <Repeat2 className="h-4 w-4" />
                  Reenviar con misma key
                </Button>
              </div>
            </form>

            <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-4 rounded-sm">
              <p className="text-xs font-semibold text-[var(--ink-parchment)] mb-2">
                Resultado de idempotencia
              </p>
              {lastSaleResult ? (
                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={lastSaleResult.replayed ? 'aurea' : 'optimal'} mono>
                      HTTP {lastSaleResult.status}
                    </Badge>
                    <Badge tone={lastSaleResult.replayed ? 'warning' : 'optimal'} mono>
                      X-Idempotency-Replayed: {String(lastSaleResult.replayed)}
                    </Badge>
                  </div>
                  <p className="font-telemetry text-[var(--ink-parchment)]">
                    Orden: {lastSaleResult.orderNumber}
                  </p>
                  <p className="font-telemetry text-[11px] text-[var(--ink-ash)] break-all">
                    key: {lastSaleResult.key}
                  </p>
                  <p className="font-telemetry text-[11px] text-[var(--ink-muted)] break-all">
                    trace_id: {lastSaleResult.traceId}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-[var(--ink-muted)]">
                  Emite una venta para visualizar el estado HTTP 201 inicial y luego pulsa
                  &ldquo;Reenviar con misma key&rdquo; para comprobar HTTP 200 idempotente.
                </p>
              )}
            </div>
          </div>
        </Panel>
      ) : null}

      {/* Ajustes / Merma */}
      {tab === 'adjust' && canAdjust ? (
        <Panel>
          <PanelHeader
            title="Ajustes y Merma de Inventario"
            description="Si la merma supera el 5% del stock actual, el backend no descuenta inventario y crea una solicitud SoD."
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              adjustMutation.mutate();
            }}
            className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4 items-end"
          >
            <div>
              <label className="block text-xs text-[var(--ink-ash)] mb-1">Bóveda</label>
              <select
                value={adjWarehouse}
                onChange={(e) => setAdjWarehouse(e.target.value)}
                className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs font-telemetry"
              >
                <option value="BOD-MCH-A">BOD-MCH-A</option>
                <option value="BOD-MCH-B">BOD-MCH-B</option>
                <option value="BOD-GYE-PT">BOD-GYE-PT</option>
                <option value="BOD-UIO-BQ">BOD-UIO-BQ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[var(--ink-ash)] mb-1">Lote QR</label>
              <input
                required
                value={adjBatch}
                onChange={(e) => setAdjBatch(e.target.value)}
                className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--ink-ash)] mb-1">qtyDelta (negativo = merma)</label>
              <input
                required
                type="number"
                step="0.5"
                value={adjDelta}
                onChange={(e) => setAdjDelta(Number(e.target.value))}
                className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
              />
            </div>
            <Button type="submit" variant="primary" disabled={adjustMutation.isPending}>
              Registrar ajuste
            </Button>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs text-[var(--ink-ash)] mb-1">Motivo auditable</label>
              <input
                required
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs"
              />
            </div>
          </form>
        </Panel>
      ) : null}

      {/* Kardex */}
      {tab === 'kardex' ? (
        <Panel>
          <PanelHeader
            title="Kardex Inmutable"
            description="Filtrado exacto por warehouse_id y batch_id."
            actions={
              <div className="flex flex-wrap gap-2">
                <input
                  value={kWh}
                  onChange={(e) => setKWh(e.target.value)}
                  placeholder="warehouse_id"
                  className="h-8 w-36 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2.5 text-xs font-telemetry"
                />
                <input
                  value={kBatch}
                  onChange={(e) => setKBatch(e.target.value)}
                  placeholder="batch_id"
                  className="h-8 w-36 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2.5 text-xs font-telemetry"
                />
              </div>
            }
          />
          <div className="overflow-x-auto">
            {(kardexQuery.data?.items ?? []).length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="Sin movimientos de inventario"
                  description="Los ingresos SCM, ventas ERP, mermas y compensaciones DLQ aparecerán aquí ordenados cronológicamente."
                />
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
                  <tr>
                    <th className="px-4 py-2.5">Fecha</th>
                    <th className="px-4 py-2.5">Tipo</th>
                    <th className="px-4 py-2.5">Bóveda</th>
                    <th className="px-4 py-2.5">Lote</th>
                    <th className="px-4 py-2.5 text-right">Delta</th>
                    <th className="px-4 py-2.5 text-right">Saldo</th>
                    <th className="px-4 py-2.5">Notas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {kardexQuery.data?.items.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-2.5 font-telemetry text-[11px] text-[var(--ink-ash)]">
                        {new Date(m.createdAt).toLocaleString('es-EC')}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          tone={
                            m.movementType === 'COMPENSACION'
                              ? 'warning'
                              : Number(m.qtyDelta) > 0
                                ? 'optimal'
                                : 'neutral'
                          }
                          mono
                        >
                          {m.movementType}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 font-telemetry">{m.warehouseId}</td>
                      <td className="px-4 py-2.5 font-telemetry text-[var(--accent-aurea)]">
                        {m.batch?.qrCode ?? m.batchId}
                      </td>
                      <td className={`px-4 py-2.5 text-right font-telemetry font-semibold ${Number(m.qtyDelta) < 0 ? 'text-[var(--status-critical)]' : 'text-[var(--status-optimal)]'}`}>
                        {Number(m.qtyDelta) > 0 ? `+${Number(m.qtyDelta)}` : Number(m.qtyDelta)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-telemetry">{Number(m.balanceAfter)}</td>
                      <td className="px-4 py-2.5 text-[var(--ink-ash)]">{m.notes ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Panel>
      ) : null}

      {/* Ventas & Facturas */}
      {tab === 'orders' && canReadSalesAndCrm ? (
        <div className="grid gap-5 xl:grid-cols-2">
          <Panel className="overflow-x-auto">
            <PanelHeader title="Órdenes de Venta" />
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
                <tr>
                  <th className="px-4 py-2.5">Orden</th>
                  <th className="px-4 py-2.5">Cliente</th>
                  <th className="px-4 py-2.5">Estado</th>
                  <th className="px-4 py-2.5 text-right">Total USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {(salesQuery.data ?? []).map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-2.5 font-telemetry font-semibold">{o.orderNumber}</td>
                    <td className="px-4 py-2.5 text-[var(--ink-ash)]">{o.customer?.name ?? o.customerId}</td>
                    <td className="px-4 py-2.5">
                      <Badge
                        tone={
                          o.status === 'FACTURADA'
                            ? 'optimal'
                            : o.status === 'COMPENSADA'
                              ? 'warning'
                              : o.status === 'ANULADA'
                                ? 'critical'
                                : 'aurea'
                        }
                        mono
                      >
                        {o.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right font-telemetry">${Number(o.totalAmount).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <Panel className="overflow-x-auto">
            <PanelHeader title="Facturas Emitidas" />
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
                <tr>
                  <th className="px-4 py-2.5">Factura</th>
                  <th className="px-4 py-2.5">Orden</th>
                  <th className="px-4 py-2.5">Emitida</th>
                  <th className="px-4 py-2.5 text-right">USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {(invoicesQuery.data ?? []).map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-4 py-2.5 font-telemetry text-[var(--status-optimal)]">{inv.invoiceNumber}</td>
                    <td className="px-4 py-2.5 font-telemetry">{inv.salesOrder?.orderNumber ?? '—'}</td>
                    <td className="px-4 py-2.5 font-telemetry text-[11px] text-[var(--ink-ash)]">
                      {new Date(inv.issuedAt).toLocaleString('es-EC')}
                    </td>
                    <td className="px-4 py-2.5 text-right font-telemetry">${Number(inv.totalAmount).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
      ) : null}

      <Modal
        open={Boolean(releaseQr)}
        title={`Solicitar liberación — ${releaseQr ?? ''}`}
        description="Genera una aprobación formal de liberación de cuarentena en la bandeja SoD."
        onClose={() => setReleaseQr(null)}
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="erp-release-reason" className="block text-xs font-medium text-[var(--ink-ash)] mb-1.5">
              Motivo de liberación (mínimo 5 caracteres)
            </label>
            <textarea
              id="erp-release-reason"
              rows={3}
              value={releaseReason}
              onChange={(e) => setReleaseReason(e.target.value)}
              className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] p-2.5 text-sm text-[var(--ink-parchment)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReleaseQr(null)}>Cancelar</Button>
            <Button
              variant="primary"
              disabled={releaseMutation.isPending || releaseReason.trim().length < 5}
              onClick={() => {
                if (releaseQr) releaseMutation.mutate({ qr: releaseQr, reason: releaseReason.trim() });
              }}
            >
              {releaseMutation.isPending ? 'Enviando...' : 'Enviar solicitud'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
