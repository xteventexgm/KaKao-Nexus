'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import QRCode from 'qrcode';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExternalLink, Printer, ShieldCheck, Unlock } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-provider';
import { fetchBatchByQr, requestBatchRelease } from '@/lib/api/erp';
import { canRequestQuarantineRelease } from '@/lib/rbac/permissions';
import { ApiError } from '@/lib/api/client';
import { useToast } from '@/components/ui/toast';
import { Badge, Button, Panel } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, Modal, Skeleton } from '@/components/ui/overlays';
import { ThreeErrorBoundary } from '@/components/three/three-error-boundary';

const CacaoHero3D = dynamic(
  () => import('@/components/three/cacao-hero-3d').then((m) => m.CacaoHero3D),
  { ssr: false },
);

export function BatchCertificateView({ code }: { code: string }) {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [qrSvg, setQrSvg] = useState<string>('');
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [releaseReason, setReleaseReason] = useState('Inspección de calidad aprobada: lote apto para despacho');

  const query = useQuery({
    queryKey: ['batch-cert', code],
    queryFn: () => fetchBatchByQr(code),
  });

  const releaseMutation = useMutation({
    mutationFn: () => requestBatchRelease(code, releaseReason.trim()),
    onSuccess: (approval) => {
      pushToast({
        tone: 'success',
        title: `Solicitud creada: ${approval.approvalCode}`,
        description: 'Enviada a la bandeja de Aprobaciones para firma gerencial o biométrica.',
      });
      setReleaseOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['erp-batches'] });
      void queryClient.invalidateQueries({ queryKey: ['batch-cert', code] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'No se pudo solicitar la liberación',
        description: err instanceof ApiError ? err.message : 'Error de red',
        traceId: err instanceof ApiError ? err.trace_id : undefined,
      });
    },
  });

  useEffect(() => {
    let active = true;
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/lote/${encodeURIComponent(code)}`
        : `https://aureakakao.ec/lote/${encodeURIComponent(code)}`;
    QRCode.toString(url, { type: 'svg', margin: 2, color: { dark: '#1F1611', light: '#FFFFFF' } })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        // ignore QR error
      });
    return () => {
      active = false;
    };
  }, [code]);

  if (query.isLoading) {
    return <Skeleton className="h-[520px]" />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorBanner
        title={`No se pudo cargar el certificado del lote ${code}`}
        message={query.error instanceof ApiError ? query.error.message : 'Lote no encontrado'}
        traceId={query.error instanceof ApiError ? query.error.trace_id : undefined}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const batch = query.data;
  const climatePoints = [...(batch.climateHistory ?? [])]
    .reverse()
    .map((p) => ({
      hora: new Date(p.ts).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }),
      temp: Number(p.temperature_c),
      hr: Number(p.humidity_pct),
    }));

  return (
    <div className="space-y-5">
      <div className="print-hide flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-[var(--ink-parchment)]">
            Certificado Finca-a-Barra
          </h1>
          <p className="text-xs text-[var(--ink-ash)]">
            Documento imprimible A4 con QR público y línea temporal climática.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {batch.status === 'CUARENTENA_CALIDAD' && canRequestQuarantineRelease(user?.role) ? (
            <Button variant="optimal" onClick={() => setReleaseOpen(true)}>
              <Unlock className="h-4 w-4" />
              Solicitar liberación
            </Button>
          ) : null}
          <Link href={`/lote/${encodeURIComponent(batch.qrCode)}`}>
            <Button variant="secondary">
              <ExternalLink className="h-4 w-4" />
              Ver ficha pública
            </Button>
          </Link>
          <Button variant="primary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Imprimir certificado A4
          </Button>
        </div>
      </div>

      <Panel className="print-sheet p-6 lg:p-8 space-y-6 print:space-y-4">
        <div className="flex flex-wrap print:flex-nowrap items-start justify-between gap-6 print:gap-4 border-b border-[var(--border-strong)] pb-6 print:pb-4">
          <div className="space-y-2 print:space-y-1.5 max-w-xl min-w-0">
            <img
              src="/assets/brand/aurea-kakao-mark.svg"
              alt="Aurea Kakao S.A."
              className="h-10 w-10 mb-2 print:hidden"
            />
            <img
              src="/assets/brand/aurea-kakao-logo-dark.svg"
              alt="KAKAO NEXUS — Aurea Kakao S.A."
              className="hidden print:block h-8 w-auto mb-2"
            />
            <p className="font-telemetry text-xs print:text-[10px] text-[var(--accent-aurea)]">
              CERTIFICADO DE TRAZABILIDAD — AUREA KAKAO S.A.
            </p>
            <h2 className="font-display text-3xl print:text-2xl font-medium text-[var(--ink-parchment)]">
              {batch.product.name}
            </h2>
            <p className="text-sm print:text-xs text-[var(--ink-ash)]">
              Origen certificado: <strong className="text-[var(--ink-parchment)]">{batch.originFarm}</strong>
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2 print:pt-1">
              <Badge tone="aurea" mono>{batch.qrCode}</Badge>
              <Badge tone={batch.status === 'DISPONIBLE' ? 'optimal' : 'critical'} mono>
                <ShieldCheck className="h-3.5 w-3.5" />
                {batch.status}
              </Badge>
              <Badge mono>{batch.product.sku}</Badge>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="print-hide hidden md:block w-[152px] h-[152px]">
              <ThreeErrorBoundary fallback={null}>
                <CacaoHero3D model="pod" className="w-[152px] h-[152px]" />
              </ThreeErrorBoundary>
            </div>
            <div className="rounded-sm border border-[var(--border-strong)] bg-white p-2.5 print:p-2 flex flex-col items-center">
              {qrSvg ? (
                <div
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                  className="h-[136px] w-[136px] print:h-[108px] print:w-[108px] [&>svg]:h-full [&>svg]:w-full [&>svg]:block"
                />
              ) : (
                <div className="h-[136px] w-[136px] print:h-[108px] print:w-[108px] bg-[#F6F1E9]" />
              )}
              <p className="mt-2 print:mt-1 text-center font-telemetry text-[10px] text-[#1F1611]">{batch.qrCode}</p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 print:gap-3 grid-cols-1 sm:grid-cols-3 print:grid-cols-3 text-xs print:text-[11px]">
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3.5 print:py-2.5 print:px-3 rounded-sm">
            <p className="text-[var(--ink-ash)]">Fecha de cosecha</p>
            <p className="mt-1 font-telemetry text-sm print:text-xs font-semibold">
              {new Date(batch.harvestDate).toLocaleDateString('es-EC')}
            </p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3.5 print:py-2.5 print:px-3 rounded-sm">
            <p className="text-[var(--ink-ash)]">Vencimiento estimado</p>
            <p className="mt-1 font-telemetry text-sm print:text-xs font-semibold">
              {batch.expiryDate ? new Date(batch.expiryDate).toLocaleDateString('es-EC') : 'Sin fecha'}
            </p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3.5 print:py-2.5 print:px-3 rounded-sm">
            <p className="text-[var(--ink-ash)]">Stock actual por bóveda</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {batch.inventoryStocks.map((st) => (
                <Badge key={st.id} mono>
                  {st.warehouseId}: {Number(st.qtyOnHand)} {batch.product.unit}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {batch.quarantineNote ? (
          <div className="border border-[var(--status-critical)]/45 bg-[var(--status-critical-soft)] p-3.5 print:py-2 print:px-3 text-xs print:text-[11px] rounded-sm">
            <strong>Nota de cuarentena:</strong> {batch.quarantineNote}
          </div>
        ) : null}

        {/* Línea temporal térmica */}
        <div>
          <h3 className="text-sm print:text-xs font-semibold text-[var(--ink-parchment)] mb-3 print:mb-2">
            Cadena climática (límites óptimos: 16–22 °C / 50–65% HR)
          </h3>
          {climatePoints.length === 0 ? (
            <EmptyState
              title="Aún no hay lecturas climáticas registradas"
              description="Esta bóveda todavía no registra historial de temperatura y humedad. En cuanto los sensores ambientales transmitan lecturas, la curva climática aparecerá automáticamente aquí."
            />
          ) : (
            <div className="h-[220px] print:h-[170px] w-full border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3 rounded-sm">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={climatePoints}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                  <XAxis dataKey="hora" tick={{ fill: 'var(--ink-ash)', fontSize: 11 }} />
                  <YAxis tick={{ fill: 'var(--ink-ash)', fontSize: 11 }} />
                  <Tooltip />
                  <ReferenceLine y={22} stroke="#E35A5A" strokeDasharray="4 4" label="Máx 22 °C" />
                  <ReferenceLine y={16} stroke="#3CD099" strokeDasharray="4 4" label="Mín 16 °C" />
                  <Line type="monotone" dataKey="temp" name="Temp °C" stroke="#C99438" strokeWidth={2} />
                  <Line type="monotone" dataKey="hr" name="HR %" stroke="#3CD099" strokeWidth={1.6} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Kardex resumido */}
        <div>
          <h3 className="text-sm print:text-xs font-semibold text-[var(--ink-parchment)] mb-2 print:mb-1.5">
            Trazabilidad de movimientos ({batch.stockMovements.length})
          </h3>
          <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-sm">
            <table className="w-full text-left text-xs print:text-[10.5px]">
              <thead className="bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
                <tr>
                  <th className="px-3 py-2 print:py-1.5">Fecha</th>
                  <th className="px-3 py-2 print:py-1.5">Tipo</th>
                  <th className="px-3 py-2 print:py-1.5">Bóveda</th>
                  <th className="px-3 py-2 print:py-1.5 text-right">Delta</th>
                  <th className="px-3 py-2 print:py-1.5 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {batch.stockMovements.slice(0, 10).map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2 print:py-1 font-telemetry text-[11px] print:text-[10px]">{new Date(m.createdAt).toLocaleString('es-EC')}</td>
                    <td className="px-3 py-2 print:py-1 font-telemetry">{m.movementType}</td>
                    <td className="px-3 py-2 print:py-1 font-telemetry">{m.warehouseId}</td>
                    <td className="px-3 py-2 print:py-1 text-right font-telemetry">{Number(m.qtyDelta)}</td>
                    <td className="px-3 py-2 print:py-1 text-right font-telemetry">{Number(m.balanceAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pie oficial solo visible en impresión A4 */}
        <footer className="hidden print:flex items-center justify-between gap-4 border-t border-[var(--border-strong)] pt-3 text-[10px] text-[var(--ink-muted)]">
          <span>Emitido: {new Date().toLocaleString('es-EC')}</span>
          <span className="font-semibold text-[var(--ink-ash)]">Aurea Kakao S.A. — Machala, El Oro, Ecuador</span>
          <span className="font-telemetry">{batch.qrCode}</span>
        </footer>
      </Panel>

      <Modal
        open={releaseOpen}
        title={`Solicitar liberación de ${batch.qrCode}`}
        description="Creará una solicitud formal en Aprobaciones (LIBERACION_CUARENTENA) con segregación de funciones."
        onClose={() => setReleaseOpen(false)}
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="release-reason" className="block text-xs font-medium text-[var(--ink-ash)] mb-1.5">
              Motivo de liberación (mínimo 5 caracteres)
            </label>
            <textarea
              id="release-reason"
              rows={3}
              value={releaseReason}
              onChange={(e) => setReleaseReason(e.target.value)}
              className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] p-2.5 text-sm text-[var(--ink-parchment)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReleaseOpen(false)}>Cancelar</Button>
            <Button
              variant="primary"
              disabled={releaseMutation.isPending || releaseReason.trim().length < 5}
              onClick={() => releaseMutation.mutate()}
            >
              {releaseMutation.isPending ? 'Enviando solicitud...' : 'Enviar solicitud'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
