import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  canAccessRoute,
  canAcknowledgeAlert,
  canHydrateAlerts,
  canRequestQuarantineRelease,
  canUpdateOpportunity,
  getDefaultRoute,
  isReadOnlyAuditor,
} from '@/lib/rbac/permissions';
import { apiFetchWithMeta, ApiError, buildQuery } from '@/lib/api/client';
import { acknowledgeAlertRequest, fetchAlerts } from '@/lib/api/alerts';
import { fetchPublicBatchByQr, requestBatchRelease } from '@/lib/api/erp';
import { WsEventSchema } from '@/lib/realtime/ws-schemas';
import { motionTokens, springs } from '@/lib/motion-tokens';

describe('RBAC permissions matrix (6 roles)', () => {
  it('routes each role to a safe initial view without triggering 403', () => {
    expect(getDefaultRoute('SUPER_ADMIN')).toBe('/dashboard');
    expect(getDefaultRoute('GERENTE_GENERAL')).toBe('/dashboard');
    expect(getDefaultRoute('GERENTE_SEDE')).toBe('/dashboard');
    expect(getDefaultRoute('OPERADOR_BODEGA')).toBe('/erp');
    expect(getDefaultRoute('VENDEDOR_CRM')).toBe('/crm');
    expect(getDefaultRoute('AUDITOR')).toBe('/audit');
  });

  it('prevents OPERADOR_BODEGA from accessing dashboard, crm, and audit', () => {
    expect(canAccessRoute('OPERADOR_BODEGA', '/dashboard')).toBe(false);
    expect(canAccessRoute('OPERADOR_BODEGA', '/crm')).toBe(false);
    expect(canAccessRoute('OPERADOR_BODEGA', '/audit')).toBe(false);
    expect(canAccessRoute('OPERADOR_BODEGA', '/erp')).toBe(true);
    expect(canAccessRoute('OPERADOR_BODEGA', '/scm')).toBe(true);
    expect(canHydrateAlerts('OPERADOR_BODEGA')).toBe(false);
  });

  it('prevents VENDEDOR_CRM from accessing scm, dashboard, and audit', () => {
    expect(canAccessRoute('VENDEDOR_CRM', '/scm')).toBe(false);
    expect(canAccessRoute('VENDEDOR_CRM', '/dashboard')).toBe(false);
    expect(canAccessRoute('VENDEDOR_CRM', '/audit')).toBe(false);
    expect(canAccessRoute('VENDEDOR_CRM', '/crm')).toBe(true);
    expect(canAccessRoute('VENDEDOR_CRM', '/erp')).toBe(true);
    expect(canHydrateAlerts('VENDEDOR_CRM')).toBe(false);
  });

  it('restricts /chaos strictly to SUPER_ADMIN', () => {
    expect(canAccessRoute('SUPER_ADMIN', '/chaos')).toBe(true);
    expect(canAccessRoute('GERENTE_GENERAL', '/chaos')).toBe(false);
    expect(canAccessRoute('AUDITOR', '/chaos')).toBe(false);
  });

  it('flags AUDITOR as read-only while allowing global audit visibility', () => {
    expect(isReadOnlyAuditor('AUDITOR')).toBe(true);
    expect(canAccessRoute('AUDITOR', '/audit')).toBe(true);
    expect(canHydrateAlerts('AUDITOR')).toBe(true);
    expect(canAcknowledgeAlert('AUDITOR')).toBe(false);
    expect(canRequestQuarantineRelease('AUDITOR')).toBe(false);
    expect(canUpdateOpportunity('AUDITOR')).toBe(false);
  });

  it('matches PR #6 RBAC for alerts acknowledge, quarantine release, and CRM opportunities', () => {
    expect(canAcknowledgeAlert('SUPER_ADMIN')).toBe(true);
    expect(canAcknowledgeAlert('GERENTE_GENERAL')).toBe(true);
    expect(canAcknowledgeAlert('GERENTE_SEDE')).toBe(true);
    expect(canAcknowledgeAlert('OPERADOR_BODEGA')).toBe(true);
    expect(canAcknowledgeAlert('VENDEDOR_CRM')).toBe(false);

    expect(canRequestQuarantineRelease('OPERADOR_BODEGA')).toBe(true);
    expect(canRequestQuarantineRelease('GERENTE_SEDE')).toBe(true);
    expect(canRequestQuarantineRelease('VENDEDOR_CRM')).toBe(false);

    expect(canUpdateOpportunity('VENDEDOR_CRM')).toBe(true);
    expect(canUpdateOpportunity('GERENTE_SEDE')).toBe(true);
    expect(canUpdateOpportunity('OPERADOR_BODEGA')).toBe(false);
    expect(canAccessRoute('VENDEDOR_CRM', '/lote/QR-DEMO-CONC-001')).toBe(true);
  });
});

describe('API client & snake_case query serializer', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('omits empty/undefined keys and preserves snake_case', () => {
    expect(
      buildQuery({
        site_id: 'SEDE-MCH',
        warehouse_id: '',
        batch_id: undefined,
        limit: 50,
        offset: 0,
      }),
    ).toBe('?site_id=SEDE-MCH&limit=50&offset=0');
  });

  it('detects idempotency replay via status 200 when CORS hides X-Idempotency-Replayed', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'ord-1', orderNumber: 'VTA-2027-100001' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const res = await apiFetchWithMeta<{ id: string }>('/erp/sales', {
      method: 'POST',
      idempotencyKey: 'uuid-test-1',
      body: JSON.stringify({ siteId: 'SEDE-MCH' }),
    });

    expect(res.replayed).toBe(true);
    expect(res.status).toBe(200);
    expect(res.traceId.length).toBeGreaterThan(8);
  });

  it('preserves structured AI 503 degraded fallback payload', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          statusCode: 503,
          fallback: true,
          reason: 'CIRCUIT_OPEN',
          circuitState: 'OPEN',
          message: 'IA offline',
          cachedKpis: { scope: 'GLOBAL', kpis: [] },
          trace_id: 'trace-ai-503',
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await expect(
      apiFetchWithMeta('/ai/chat', { method: 'POST', body: JSON.stringify({ question: 'hola' }) }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      statusCode: 503,
      fallback: true,
      circuitState: 'OPEN',
      trace_id: 'trace-ai-503',
    });
    expect(new ApiError(503, { message: 'x' }).statusCode).toBe(503);
  });
});

describe('WebSocket/SSE contract schemas & motion tokens', () => {
  it('validates all 5 snake_case realtime event contracts', () => {
    const ts = '2026-12-29T10:00:00.000Z';
    expect(
      WsEventSchema.safeParse({
        event: 'telemetry.updated',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        device_id: 'env-01',
        temperature_c: 20.4,
        humidity_pct: 58.1,
        timestamp: ts,
      }).success,
    ).toBe(true);

    expect(
      WsEventSchema.safeParse({
        event: 'approval.updated',
        approval_id: 'APR-2027-0042',
        site_id: 'SEDE-MCH',
        status: 'APROBADA',
        verification_method: 'BIOMETRIC_PHYSICAL',
        decided_by: 'Valeria Mendoza (GG)',
        decided_at: ts,
      }).success,
    ).toBe(true);

    expect(
      WsEventSchema.safeParse({
        event: 'biometric.event',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        device_id: 'bio-01',
        event_type: 'FINGERPRINT_DENIED',
        mode: 'ACCESS',
        consecutive_failures: 3,
        dispatch_blocked: true,
        timestamp: ts,
      }).success,
    ).toBe(true);

    expect(
      WsEventSchema.safeParse({
        event: 'device.status',
        device_id: 'bio-01',
        site_id: 'SEDE-MCH',
        status: 'online',
        timestamp: ts,
      }).success,
    ).toBe(true);

    expect(
      WsEventSchema.safeParse({
        event: 'alert.triggered',
        alert_id: 'al-1',
        rule_code: 'R-CLIM-01',
        site_id: 'SEDE-MCH',
        severity: 'CRITICA',
        title: 'Excursión térmica',
        message: 'Temp > 22 °C',
        timestamp: ts,
      }).success,
    ).toBe(true);

    expect(
      WsEventSchema.safeParse({
        event: 'alert.acknowledged',
        alert_id: 'al-1',
        site_id: 'SEDE-MCH',
        status: 'RECONOCIDA',
        acknowledged_by: 'usr-ger-01',
        acknowledged_at: ts,
      }).success,
    ).toBe(true);
  });

  it('calls new PR #6 endpoints for alerts, public batch QR, and quarantine release', async () => {
    const ts = '2026-12-30T10:00:00.000Z';
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ items: [], total: 0, limit: 50, offset: 0 }), { status: 200 }),
    );
    await fetchAlerts({ site_id: 'SEDE-MCH', limit: 50 });
    expect(String(fetchSpy.mock.calls[0]?.[0])).toContain('/alerts?site_id=SEDE-MCH&limit=50');

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'al-1', status: 'RECONOCIDA' }), { status: 200 }),
    );
    await acknowledgeAlertRequest('al-1');
    expect(String(fetchSpy.mock.calls[1]?.[0])).toContain('/alerts/al-1/acknowledge');

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          qrCode: 'QR-DEMO-CONC-001',
          productName: 'Cacao Arriba',
          sku: 'CAC-ARR-001',
          originFarm: 'El Oro',
          harvestDate: ts,
          status: 'DISPONIBLE',
          climateSummary: { avgTempC: 20.1, avgHumidityPct: 58.2, samplesCount: 4 },
        }),
        { status: 200 },
      ),
    );
    const pub = await fetchPublicBatchByQr('QR-DEMO-CONC-001');
    expect(pub.climateSummary.samplesCount).toBe(4);
    const pubHeaders = (fetchSpy.mock.calls[2]?.[1] as RequestInit | undefined)?.headers as Record<string, string>;
    expect(pubHeaders.Authorization).toBeUndefined();

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'apr-1', approvalCode: 'APR-2026-9999' }), { status: 201 }),
    );
    await requestBatchRelease('QR-DEMO-CONC-001', 'Calidad aprobada tras inspección');
    expect(String(fetchSpy.mock.calls[3]?.[0])).toContain('/erp/batches/QR-DEMO-CONC-001/request-release');
  });

  it('keeps stagger tokens inside the 0.05-0.10s rule', () => {
    expect(motionTokens.stagger.tight).toBeGreaterThanOrEqual(0.05);
    expect(motionTokens.stagger.normal).toBeLessThanOrEqual(0.1);
    expect(springs.snappy.stiffness).toBeGreaterThan(0);
  });
});
