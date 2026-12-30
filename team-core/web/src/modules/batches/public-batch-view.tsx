'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import QRCode from 'qrcode';
import { useQuery } from '@tanstack/react-query';
import { Printer, ShieldCheck, Thermometer } from 'lucide-react';
import { fetchPublicBatchByQr } from '@/lib/api/erp';
import { ApiError } from '@/lib/api/client';
import { Badge, Button, Panel } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, Skeleton } from '@/components/ui/overlays';
import { ThreeErrorBoundary } from '@/components/three/three-error-boundary';

const CacaoHero3D = dynamic(
  () => import('@/components/three/cacao-hero-3d').then((m) => m.CacaoHero3D),
  { ssr: false },
);

export function PublicBatchView({ qr }: { qr: string }) {
  const [qrSvg, setQrSvg] = useState('');

  const query = useQuery({
    queryKey: ['public-batch', qr],
    queryFn: () => fetchPublicBatchByQr(qr),
    retry: 1,
  });

  useEffect(() => {
    let active = true;
    const url = typeof window !== 'undefined' ? window.location.href : `https://aureakakao.ec/lote/${encodeURIComponent(qr)}`;
    QRCode.toString(url, { type: 'svg', margin: 2, color: { dark: '#1F1611', light: '#FFFFFF' } })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [qr]);

  return (
    <div className="min-h-screen bg-[var(--surface-vault)] text-[var(--ink-parchment)] py-8 px-4 sm:px-6 print:bg-white print:py-0 print:px-0">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="print-hide flex flex-wrap items-center justify-between gap-3">
          <Link href="/login" className="inline-flex items-center gap-2.5">
            <img src="/assets/brand/aurea-kakao-logo.svg" alt="KAKAO NEXUS — Aurea Kakao S.A." className="h-9 w-auto" />
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Imprimir certificado A4
            </Button>
            <Link href="/login">
              <Button variant="ghost" size="sm">Portal corporativo</Button>
            </Link>
          </div>
        </div>

        {query.isLoading ? (
          <Skeleton className="h-[460px]" />
        ) : query.isError || !query.data ? (
          <ErrorBanner
            title={`No se encontró el lote ${qr}`}
            message={query.error instanceof ApiError ? query.error.message : 'Verifica el código QR impreso en el empaque.'}
            traceId={query.error instanceof ApiError ? query.error.trace_id : undefined}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <Panel className="print-sheet p-6 lg:p-8 space-y-6 print:space-y-4">
            <div className="flex flex-wrap print:flex-nowrap items-start justify-between gap-6 border-b border-[var(--border-strong)] pb-6 print:pb-4">
              <div className="space-y-2 max-w-xl min-w-0">
                <img
                  src="/assets/brand/aurea-kakao-logo-dark.svg"
                  alt="KAKAO NEXUS — Aurea Kakao S.A."
                  className="hidden print:block h-8 w-auto mb-2"
                />
                <p className="font-telemetry text-xs print:text-[10px] text-[var(--accent-aurea)]">
                  CERTIFICADO PÚBLICO DE ORIGEN — AUREA KAKAO S.A.
                </p>
                <h1 className="font-display text-3xl print:text-2xl font-medium text-[var(--ink-parchment)]">
                  {query.data.productName}
                </h1>
                <p className="text-sm print:text-xs text-[var(--ink-ash)]">
                  Finca de origen: <strong className="text-[var(--ink-parchment)]">{query.data.originFarm}</strong>
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <Badge tone="aurea" mono>{query.data.qrCode}</Badge>
                  <Badge tone={query.data.status === 'DISPONIBLE' ? 'optimal' : 'critical'} mono>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {query.data.status}
                  </Badge>
                  <Badge mono>{query.data.sku}</Badge>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="print-hide hidden sm:block w-[144px] h-[144px]">
                  <ThreeErrorBoundary fallback={null}>
                    <CacaoHero3D model="pod" className="w-[144px] h-[144px]" />
                  </ThreeErrorBoundary>
                </div>
                <div className="rounded-sm border border-[var(--border-strong)] bg-white p-2.5 print:p-2 flex flex-col items-center">
                  {qrSvg ? (
                    <div
                      dangerouslySetInnerHTML={{ __html: qrSvg }}
                      className="h-[124px] w-[124px] print:h-[104px] print:w-[104px] [&>svg]:h-full [&>svg]:w-full [&>svg]:block"
                    />
                  ) : (
                    <div className="h-[124px] w-[124px] bg-[#F6F1E9]" />
                  )}
                  <p className="mt-2 print:mt-1 text-center font-telemetry text-[10px] text-[#1F1611]">
                    {query.data.qrCode}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 print:grid-cols-2 text-xs">
              <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-4 rounded-sm">
                <p className="text-[var(--ink-ash)]">Fecha de cosecha</p>
                <p className="mt-1 font-telemetry text-base font-semibold">
                  {new Date(query.data.harvestDate).toLocaleDateString('es-EC')}
                </p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-4 rounded-sm">
                <p className="text-[var(--ink-ash)]">Vencimiento estimado</p>
                <p className="mt-1 font-telemetry text-base font-semibold">
                  {query.data.expiryDate
                    ? new Date(query.data.expiryDate).toLocaleDateString('es-EC')
                    : 'No especificado'}
                </p>
              </div>
            </div>

            <div>
              <h2 className="text-sm font-semibold text-[var(--ink-parchment)] mb-3 flex items-center gap-2">
                <Thermometer className="h-4 w-4 text-[var(--accent-aurea)]" />
                Resumen climático certificado (rango óptimo: 16–22 °C / 50–65% HR)
              </h2>
              {query.data.climateSummary.samplesCount === 0 ? (
                <EmptyState
                  title="Aún no hay lecturas climáticas registradas"
                  description="Este lote todavía no cuenta con mediciones ambientales acumuladas en bodega. Al iniciarse la monitorización continua aparecerán aquí."
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-3 print:grid-cols-3 text-xs">
                  <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-4 rounded-sm">
                    <p className="text-[var(--ink-ash)]">Temperatura promedio</p>
                    <p className="mt-1 font-telemetry text-xl font-semibold text-[var(--ink-parchment)]">
                      {query.data.climateSummary.avgTempC !== null
                        ? `${query.data.climateSummary.avgTempC.toFixed(1)} °C`
                        : 'Sin dato'}
                    </p>
                  </div>
                  <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-4 rounded-sm">
                    <p className="text-[var(--ink-ash)]">Humedad relativa promedio</p>
                    <p className="mt-1 font-telemetry text-xl font-semibold text-[var(--status-optimal)]">
                      {query.data.climateSummary.avgHumidityPct !== null
                        ? `${query.data.climateSummary.avgHumidityPct.toFixed(1)}%`
                        : 'Sin dato'}
                    </p>
                  </div>
                  <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-4 rounded-sm">
                    <p className="text-[var(--ink-ash)]">Lecturas auditadas</p>
                    <p className="mt-1 font-telemetry text-xl font-semibold text-[var(--accent-aurea)]">
                      {query.data.climateSummary.samplesCount}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <footer className="border-t border-[var(--border-strong)] pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
              <span>Consulta pública verificada — sin datos financieros internos</span>
              <span className="font-semibold text-[var(--ink-ash)]">Aurea Kakao S.A. — Machala, El Oro, Ecuador</span>
            </footer>
          </Panel>
        )}
      </div>
    </div>
  );
}
