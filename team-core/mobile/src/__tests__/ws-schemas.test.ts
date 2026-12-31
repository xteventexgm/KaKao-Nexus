import {
  AlertAcknowledgedWsEventSchema,
  AlertTriggeredEventSchema,
  ApprovalUpdatedWsEventSchema,
  BiometricWsEventSchema,
  DeviceStatusWsEventSchema,
  TelemetryUpdatedEventSchema,
} from '@/lib/realtime/ws-schemas';

describe('Realtime WebSocket snake_case schemas', () => {
  it('validates telemetry.updated payload', () => {
    const res = TelemetryUpdatedEventSchema.safeParse({
      event: 'telemetry.updated',
      site_id: 'SEDE-MCH',
      warehouse_id: 'BOD-MCH-A',
      device_id: 'env-01',
      timestamp: '2027-01-04T10:18:10.000Z',
      temperature_c: 20.4,
      humidity_pct: 58.1,
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.is_late).toBe(false);
    }
  });

  it('validates alert.triggered payload', () => {
    const res = AlertTriggeredEventSchema.safeParse({
      event: 'alert.triggered',
      alert_id: 'alt-1',
      rule_code: 'R-CLIM-01',
      site_id: 'SEDE-MCH',
      warehouse_id: 'BOD-MCH-A',
      device_id: 'env-01',
      severity: 'CRITICA',
      title: 'Excursión térmica',
      message: 'Temperatura > 22 C',
      timestamp: '2027-01-04T10:19:00.000Z',
    });
    expect(res.success).toBe(true);
  });

  it('validates biometric.event payload', () => {
    const res = BiometricWsEventSchema.safeParse({
      event: 'biometric.event',
      site_id: 'SEDE-MCH',
      warehouse_id: 'BOD-MCH-A',
      device_id: 'bio-01',
      event_type: 'FINGERPRINT_DENIED',
      mode: 'ACCESS',
      consecutive_failures: 3,
      dispatch_blocked: true,
      timestamp: '2027-01-04T10:20:00.000Z',
    });
    expect(res.success).toBe(true);
  });

  it('validates device.status and approval.updated payloads', () => {
    expect(
      DeviceStatusWsEventSchema.safeParse({
        event: 'device.status',
        device_id: 'env-02',
        site_id: 'SEDE-GYE',
        status: 'online',
        timestamp: '2027-01-04T10:21:00.000Z',
      }).success,
    ).toBe(true);

    expect(
      ApprovalUpdatedWsEventSchema.safeParse({
        event: 'approval.updated',
        approval_id: 'APR-2027-0042',
        site_id: 'SEDE-MCH',
        status: 'APROBADA',
        verification_method: 'BIOMETRIC_PHYSICAL',
      }).success,
    ).toBe(true);

    expect(
      AlertAcknowledgedWsEventSchema.safeParse({
        event: 'alert.acknowledged',
        alert_id: 'alt-1',
        site_id: 'SEDE-MCH',
        status: 'RECONOCIDA',
        acknowledged_by: 'user-gg',
        acknowledged_at: '2027-01-04T10:25:00.000Z',
      }).success,
    ).toBe(true);
  });

  it('rejects unknown site_id and invalid severity', () => {
    expect(
      AlertTriggeredEventSchema.safeParse({
        event: 'alert.triggered',
        alert_id: 'x',
        rule_code: 'R-CLIM-01',
        site_id: 'SEDE-INVALID',
        severity: 'URGENTE',
        title: 'Bad',
        message: 'Bad',
        timestamp: '2027-01-04T10:21:00.000Z',
      }).success,
    ).toBe(false);
  });
});
