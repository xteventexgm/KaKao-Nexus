'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileCheck2, UploadCloud } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-provider';
import {
  createPurchaseOrderWithMeta,
  createReception,
  downloadDocumentBlob,
  fetchDocuments,
  fetchPurchaseOrders,
  fetchReorderSuggestions,
  fetchSuppliers,
  uploadEvidenceDocument,
} from '@/lib/api/scm';
import { fetchProducts } from '@/lib/api/erp';
import { ApiError, createUuid } from '@/lib/api/client';
import {
  canCreatePurchaseOrder,
  canReceiveScm,
  isReadOnlyAuditor,
} from '@/lib/rbac/permissions';
import { useToast } from '@/components/ui/toast';
import { Badge, Button, PageHeading, Panel, PanelHeader } from '@/components/ui/primitives';
import { EmptyState, TabsNav } from '@/components/ui/overlays';
import type { DocumentUploadResponse, SiteId } from '@/types/api';

type ScmTab = 'orders' | 'receptions' | 'suppliers' | 'reorders' | 'evidences';

export function ScmView() {
  const { user, accessToken } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const readOnly = isReadOnlyAuditor(user?.role);
  const canCreatePo = !readOnly && canCreatePurchaseOrder(user?.role);
  const canRec = !readOnly && canReceiveScm(user?.role);

  const [tab, setTab] = useState<ScmTab>('orders');
  const [docEntityFilter, setDocEntityFilter] = useState('');

  // Create PO form
  const [poSite, setPoSite] = useState<SiteId>(user?.siteId ?? 'SEDE-MCH');
  const [poSupplier, setPoSupplier] = useState('');
  const [poProduct, setPoProduct] = useState('');
  const [poQty, setPoQty] = useState(500);
  const [poCost, setPoCost] = useState(4.8);
  const [poExpected, setPoExpected] = useState('2027-01-12');
  const [poNotes, setPoNotes] = useState('');
  const [poIdempKey, setPoIdempKey] = useState(() => createUuid());

  // Reception form + document upload SHA-256
  const [recPoId, setRecPoId] = useState('');
  const [recWarehouse, setRecWarehouse] = useState('BOD-MCH-A');
  const [recQty, setRecQty] = useState(500);
  const [recNotes, setRecNotes] = useState('Recepción física conforme en rampa');
  const [uploadedDoc, setUploadedDoc] = useState<DocumentUploadResponse | null>(null);
  const [uploading, setUploading] = useState(false);

  const suppliersQuery = useQuery({ queryKey: ['scm-suppliers'], queryFn: fetchSuppliers });
  const posQuery = useQuery({ queryKey: ['scm-pos'], queryFn: fetchPurchaseOrders });
  const reordersQuery = useQuery({ queryKey: ['scm-reorders'], queryFn: fetchReorderSuggestions });
  const productsQuery = useQuery({ queryKey: ['erp-products'], queryFn: fetchProducts });
  const docsQuery = useQuery({
    queryKey: ['documents-list', docEntityFilter],
    queryFn: () => fetchDocuments({ entity_type: docEntityFilter || undefined, limit: 50 }),
    enabled: tab === 'evidences',
  });

  const handleDownloadEvidence = async (id: string, name: string, expectedSha: string) => {
    if (!accessToken) return;
    try {
      const { blob, sha256Header } = await downloadDocumentBlob(id, accessToken);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({
        tone: 'success',
        title: 'Evidencia descargada',
        description: sha256Header
          ? sha256Header === expectedSha
            ? 'Integridad SHA-256 confirmada con cabecera del servidor.'
            : 'Advertencia: el hash recibido difiere del registrado.'
          : name,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Error descargando evidencia',
        description: err instanceof Error ? err.message : 'Error de red',
      });
    }
  };

  const poTotal = Number(poQty) * Number(poCost);
  const willRequireApproval = poTotal > 2000;

  const createPoMutation = useMutation({
    mutationFn: () =>
      createPurchaseOrderWithMeta(
        {
          siteId: user?.siteId ?? poSite,
          supplierId: poSupplier || suppliersQuery.data?.[0]?.id || '',
          expectedDate: poExpected || undefined,
          notes: poNotes || undefined,
          items: [
            {
              productId: poProduct || productsQuery.data?.[0]?.id || '',
              qtyOrdered: Number(poQty),
              unitCost: Number(poCost),
            },
          ],
        },
        poIdempKey,
      ),
    onSuccess: (res) => {
      pushToast({
        tone: res.data.approvalRequest ? 'warning' : 'success',
        title: `Orden ${res.data.purchaseOrder.poNumber} registrada`,
        description: res.data.approvalRequest
          ? `Supera USD 2,000 → creada ${res.data.approvalRequest.approvalCode} (PENDIENTE_APROBACION SoD).`
          : 'Auto-aprobada (≤ USD 2,000).',
        traceId: res.traceId,
      });
      setPoIdempKey(createUuid());
      void queryClient.invalidateQueries({ queryKey: ['scm-pos'] });
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'No se pudo crear la orden de compra',
        description: err instanceof ApiError ? err.message : 'Error inesperado',
        traceId: err instanceof ApiError ? err.trace_id : undefined,
      });
    },
  });

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
      pushToast({
        tone: 'error',
        title: 'Tipo de archivo no permitido',
        description: 'Solo se aceptan evidencias JPEG, PNG o PDF (máximo 5 MB).',
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      pushToast({ tone: 'error', title: 'Archivo excede 5 MB' });
      return;
    }
    setUploading(true);
    try {
      const doc = await uploadEvidenceDocument(file, {
        siteId: user?.siteId ?? poSite,
        entityType: 'receptions',
      });
      setUploadedDoc(doc);
      pushToast({
        tone: 'success',
        title: 'Evidencia subida y verificada con SHA-256',
        description: doc.originalName,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Error subiendo evidencia',
        description: err instanceof ApiError ? err.message : 'Error inesperado',
      });
    } finally {
      setUploading(false);
    }
  };

  const approvedPos = (posQuery.data ?? []).filter(
    (p) => p.status === 'APROBADA' || p.status === 'RECIBIDA_PARCIAL',
  );
  const selectedRecPo = approvedPos.find((p) => p.id === recPoId) ?? approvedPos[0] ?? null;

  const receptionMutation = useMutation({
    mutationFn: () => {
      if (!selectedRecPo || !selectedRecPo.items[0]) {
        throw new Error('Selecciona una orden de compra APROBADA.');
      }
      return createReception({
        purchaseOrderId: selectedRecPo.id,
        documentId: uploadedDoc?.id,
        notes: recNotes,
        items: [
          {
            purchaseItemId: selectedRecPo.items[0].id,
            warehouseId: recWarehouse,
            qtyReceived: Number(recQty),
          },
        ],
      });
    },
    onSuccess: (res) => {
      pushToast({
        tone: 'success',
        title: 'Recepción física confirmada',
        description: `Estado OC: ${res.purchaseOrderStatus} · OTIF completo: ${res.isComplete ? 'Sí' : 'Parcial'} · A tiempo: ${res.isOnTime ? 'Sí' : 'No'}`,
      });
      setUploadedDoc(null);
      void queryClient.invalidateQueries({ queryKey: ['scm-pos'] });
      void queryClient.invalidateQueries({ queryKey: ['erp-batches'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Error registrando recepción',
        description: err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Error',
      });
    },
  });

  return (
    <div className="space-y-4">
      <PageHeading
        title="SCM — Cadena de Suministro"
        subtitle="Proveedores, órdenes de compra (> USD 2,000 requieren aprobación SoD), recepciones con evidencia SHA-256 y reposición IoT."
      />

      <TabsNav
        tabs={[
          { id: 'orders', label: 'Órdenes de Compra', count: posQuery.data?.length },
          ...(canRec ? [{ id: 'receptions' as ScmTab, label: 'Recepción + Evidencia' }] : []),
          { id: 'suppliers', label: 'Proveedores', count: suppliersQuery.data?.length },
          { id: 'reorders', label: 'Sugerencias Reposición', count: reordersQuery.data?.length },
          { id: 'evidences', label: 'Evidencias SHA-256', count: docsQuery.data?.total },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'orders' ? (
        <div className="space-y-5">
          {canCreatePo ? (
            <Panel>
              <PanelHeader
                title="Emitir Orden de Compra (Idempotency-Key)"
                description="El servidor recalcula el total; si supera USD 2,000 nace en PENDIENTE_APROBACION."
              />
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createPoMutation.mutate();
                }}
                className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-6 items-end"
              >
                <select
                  disabled={Boolean(user?.siteId)}
                  value={user?.siteId ?? poSite}
                  onChange={(e) => setPoSite(e.target.value as SiteId)}
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs font-telemetry"
                >
                  <option value="SEDE-MCH">SEDE-MCH</option>
                  <option value="SEDE-GYE">SEDE-GYE</option>
                  <option value="SEDE-UIO">SEDE-UIO</option>
                </select>
                <select
                  value={poSupplier || suppliersQuery.data?.[0]?.id || ''}
                  onChange={(e) => setPoSupplier(e.target.value)}
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs"
                >
                  {(suppliersQuery.data ?? []).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <select
                  value={poProduct || productsQuery.data?.[0]?.id || ''}
                  onChange={(e) => setPoProduct(e.target.value)}
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs"
                >
                  {(productsQuery.data ?? []).map((p) => (
                    <option key={p.id} value={p.id}>{p.sku}</option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  min={1}
                  value={poQty}
                  onChange={(e) => setPoQty(Number(e.target.value))}
                  placeholder="Cantidad"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2.5 text-xs font-telemetry"
                />
                <input
                  required
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={poCost}
                  onChange={(e) => setPoCost(Number(e.target.value))}
                  placeholder="Costo unitario"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2.5 text-xs font-telemetry"
                />
                <Button type="submit" variant="primary" size="sm" disabled={createPoMutation.isPending}>
                  Crear OC
                </Button>
                <div className="sm:col-span-2 lg:col-span-6 flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-telemetry text-[var(--ink-parchment)] font-semibold">
                      Total estimado: USD {poTotal.toLocaleString('es-EC', { minimumFractionDigits: 2 })}
                    </span>
                    <Badge tone={willRequireApproval ? 'warning' : 'optimal'}>
                      {willRequireApproval
                        ? 'Supera USD 2,000 → requerirá aprobación SoD'
                        : '≤ USD 2,000 → auto-aprobación'}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={poExpected}
                      onChange={(e) => setPoExpected(e.target.value)}
                      className="h-8 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs font-telemetry"
                    />
                    <input
                      value={poNotes}
                      onChange={(e) => setPoNotes(e.target.value)}
                      placeholder="Nota interna opcional"
                      className="h-8 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2.5 text-xs"
                    />
                  </div>
                </div>
              </form>
            </Panel>
          ) : null}

          <Panel className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
                <tr>
                  <th className="px-4 py-3">OC</th>
                  <th className="px-4 py-3">Sede</th>
                  <th className="px-4 py-3">Proveedor</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Total USD</th>
                  <th className="px-4 py-3">Evidencias SHA-256</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {(posQuery.data ?? []).map((po) => (
                  <tr key={po.id}>
                    <td className="px-4 py-3 font-telemetry font-semibold text-[var(--accent-aurea)]">{po.poNumber}</td>
                    <td className="px-4 py-3 font-telemetry">{po.siteId}</td>
                    <td className="px-4 py-3">{po.supplier?.name ?? po.supplierId}</td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          po.status === 'PENDIENTE_APROBACION'
                            ? 'warning'
                            : po.status === 'APROBADA' || po.status === 'RECIBIDA_TOTAL'
                              ? 'optimal'
                              : po.status === 'RECHAZADA'
                                ? 'critical'
                                : 'neutral'
                        }
                        mono
                      >
                        {po.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-telemetry">${Number(po.totalAmount).toFixed(2)}</td>
                    <td className="px-4 py-3 font-telemetry text-[11px] text-[var(--ink-ash)]">
                      {po.receptions?.filter((r) => r.document).length
                        ? po.receptions
                            .filter((r) => r.document)
                            .map((r) => r.document!.sha256Hash.slice(0, 14))
                            .join(', ')
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
      ) : null}

      {tab === 'receptions' && canRec ? (
        <Panel>
          <PanelHeader
            title="Recepción física con evidencia documental SHA-256"
            description="Sube guía o foto (JPEG/PNG/PDF ≤ 5 MB) antes de confirmar la entrada a bóveda y el cálculo OTIF."
          />
          {approvedPos.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No hay órdenes APROBADAS listas para recepción"
                description="Aprueba primero OC-2027-0042 en la bandeja de Aprobaciones (o mediante huella física bio-01)."
              />
            </div>
          ) : (
            <div className="grid gap-5 p-5 lg:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-[var(--ink-ash)] mb-1">Orden de Compra Aprobada</label>
                  <select
                    value={selectedRecPo?.id ?? ''}
                    onChange={(e) => setRecPoId(e.target.value)}
                    className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs font-telemetry"
                  >
                    {approvedPos.map((po) => (
                      <option key={po.id} value={po.id}>
                        {po.poNumber} — {po.supplier?.name} (${Number(po.totalAmount).toFixed(2)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[var(--ink-ash)] mb-1">Bóveda destino</label>
                    <select
                      value={recWarehouse}
                      onChange={(e) => setRecWarehouse(e.target.value)}
                      className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs font-telemetry"
                    >
                      <option value="BOD-MCH-A">BOD-MCH-A</option>
                      <option value="BOD-MCH-B">BOD-MCH-B</option>
                      <option value="BOD-GYE-PT">BOD-GYE-PT</option>
                      <option value="BOD-UIO-BQ">BOD-UIO-BQ</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--ink-ash)] mb-1">Cantidad recibida</label>
                    <input
                      type="number"
                      min={1}
                      value={recQty}
                      onChange={(e) => setRecQty(Number(e.target.value))}
                      className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[var(--ink-ash)] mb-1">Observaciones</label>
                  <input
                    value={recNotes}
                    onChange={(e) => setRecNotes(e.target.value)}
                    className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs"
                  />
                </div>
                <Button
                  variant="primary"
                  disabled={receptionMutation.isPending}
                  onClick={() => receptionMutation.mutate()}
                >
                  {receptionMutation.isPending ? 'Registrando entrada...' : 'Confirmar recepción'}
                </Button>
              </div>

              <div className="flex flex-col justify-center rounded-sm border border-dashed border-[var(--border-strong)] bg-[var(--surface-inset)] p-6 text-center">
                <UploadCloud className="mx-auto h-8 w-8 text-[var(--accent-aurea)] mb-2" />
                <p className="text-xs font-semibold text-[var(--ink-parchment)]">
                  Evidencia documental de recepción
                </p>
                <p className="mt-1 text-[11px] text-[var(--ink-ash)]">
                  JPEG, PNG o PDF — Máximo 5 MB
                </p>
                <label className="mt-4 inline-flex cursor-pointer items-center justify-center rounded-sm border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-medium hover:border-[var(--accent-aurea)] mx-auto">
                  {uploading ? 'Calculando SHA-256...' : 'Seleccionar archivo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,application/pdf"
                    className="hidden"
                    onChange={(e) => void handleFileUpload(e.target.files?.[0])}
                  />
                </label>
                {uploadedDoc ? (
                  <div className="mt-4 border border-[var(--status-optimal)]/45 bg-[var(--status-optimal-soft)] p-3 rounded-sm text-left text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[var(--status-optimal)]">
                      <FileCheck2 className="h-4 w-4" />
                      {uploadedDoc.originalName}
                    </div>
                    <p className="mt-1 font-telemetry text-[11px] text-[var(--ink-parchment)] break-all">
                      SHA-256: {uploadedDoc.sha256Hash}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </Panel>
      ) : null}

      {tab === 'suppliers' ? (
        <Panel className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
              <tr>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Proveedor</th>
                <th className="px-4 py-3">RUC</th>
                <th className="px-4 py-3">Correo</th>
                <th className="px-4 py-3 text-right">Lead Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {(suppliersQuery.data ?? []).map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-telemetry text-[var(--accent-aurea)]">{s.code}</td>
                  <td className="px-4 py-3 font-semibold">{s.name}</td>
                  <td className="px-4 py-3 font-telemetry text-[var(--ink-ash)]">{s.taxId ?? '—'}</td>
                  <td className="px-4 py-3 text-[var(--ink-ash)]">{s.email ?? '—'}</td>
                  <td className="px-4 py-3 text-right font-telemetry">{s.leadTimeDays} días</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}

      {tab === 'reorders' ? (
        <Panel className="p-5">
          {(reordersQuery.data ?? []).length === 0 ? (
            <EmptyState
              title="Sin sugerencias automáticas pendientes"
              description="Cuando una excursión térmica R-CLIM-01 o tolva baja R-OPS-04 se active, se generarán sugerencias aquí."
            />
          ) : (
            <div className="space-y-2.5">
              {reordersQuery.data?.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3.5 rounded-sm text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--ink-parchment)]">
                      {r.product?.name ?? r.productId} — <span className="font-telemetry">{Number(r.suggestedQty)} u</span>
                    </p>
                    <p className="mt-0.5 text-[var(--ink-ash)]">{r.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="aurea" mono>{r.sourceRule ?? 'SCM'}</Badge>
                    <Badge tone="warning" mono>{r.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      ) : null}

      {tab === 'evidences' ? (
        <Panel>
          <PanelHeader
            title="Evidencias documentales SHA-256"
            description="Archivos respaldados con verificación de integridad criptográfica."
            actions={
              <select
                aria-label="Filtrar tipo de entidad"
                value={docEntityFilter}
                onChange={(e) => setDocEntityFilter(e.target.value)}
                className="h-8 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs font-telemetry"
              >
                <option value="">Todas las entidades</option>
                <option value="receptions">receptions</option>
                <option value="customers">customers</option>
              </select>
            }
          />
          <div className="overflow-x-auto">
            {(docsQuery.data?.items ?? []).length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="Aún no hay evidencias documentales"
                  description="Sube una foto o guía de remisión al confirmar una recepción física para verla listada aquí."
                />
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
                  <tr>
                    <th className="px-4 py-2.5">Archivo</th>
                    <th className="px-4 py-2.5">Entidad</th>
                    <th className="px-4 py-2.5">Sede</th>
                    <th className="px-4 py-2.5">Subido por</th>
                    <th className="px-4 py-2.5">SHA-256</th>
                    <th className="px-4 py-2.5 text-right">Descarga</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {docsQuery.data?.items.map((doc) => (
                    <tr key={doc.id}>
                      <td className="px-4 py-2.5 font-semibold">{doc.originalName}</td>
                      <td className="px-4 py-2.5 font-telemetry text-[11px]">{doc.entityType ?? '—'}</td>
                      <td className="px-4 py-2.5 font-telemetry text-[11px]">{doc.siteId ?? 'GLOBAL'}</td>
                      <td className="px-4 py-2.5 text-[var(--ink-ash)]">{doc.uploader?.fullName ?? '—'}</td>
                      <td className="px-4 py-2.5 font-telemetry text-[11px] text-[var(--accent-aurea)]" title={doc.sha256Hash}>
                        {doc.sha256Hash.slice(0, 18)}…
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleDownloadEvidence(doc.id, doc.originalName, doc.sha256Hash)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Descargar
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
