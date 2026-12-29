import {
  BiometricEventPayloadSchema,
  ClimateTelemetryPayloadSchema,
  DoorStockEventPayloadSchema,
  RabbitMqEnvelopeSchema,
  WsEventSchema,
} from '@kakao-nexus/contracts';

const VALID_SHA256 = `sha256:${'a'.repeat(64)}`;
const VALID_UUID = 'b7e4f912-8a21-4c9a-9f1a-01a2b3c4d5e6';
const VALID_TS = '2027-01-04T10:15:32.104Z';

describe('@kakao-nexus/contracts Zod Schemas', () => {
  it('acepta un evento bio-01 válido con APPROVAL_SIGN y hash SHA-256', () => {
    const parsed = BiometricEventPayloadSchema.safeParse({
      message_id: VALID_UUID,
      device_id: 'bio-01',
      site_id: 'SEDE-MCH',
      warehouse_id: 'BOD-MCH-A',
      timestamp: VALID_TS,
      event_type: 'FINGERPRINT_MATCH',
      mode: 'APPROVAL_SIGN',
      employee_code: 'EMP-GER-001',
      template_hash: VALID_SHA256,
      confidence: 94,
      consecutive_failures: 0,
      approval_id: 'APR-2027-0042',
      replayed: false,
    });
    expect(parsed.success).toBe(true);
  });

  it('rechaza imágenes o campos biométricos crudos (.strict())', () => {
    const parsed = BiometricEventPayloadSchema.safeParse({
      message_id: VALID_UUID,
      device_id: 'bio-01',
      site_id: 'SEDE-MCH',
      warehouse_id: 'BOD-MCH-A',
      timestamp: VALID_TS,
      event_type: 'FINGERPRINT_MATCH',
      mode: 'ACCESS',
      employee_code: 'EMP-GER-001',
      template_hash: VALID_SHA256,
      confidence: 94,
      consecutive_failures: 0,
      raw_image_base64: 'SHOULD_BE_REJECTED',
    });
    expect(parsed.success).toBe(false);
  });

  it('valida telemetría climática env-01 y rechaza fuera de rango físico', () => {
    expect(
      ClimateTelemetryPayloadSchema.safeParse({
        message_id: VALID_UUID,
        device_id: 'env-01',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        timestamp: VALID_TS,
        temperature_c: 21.5,
        humidity_pct: 58.2,
      }).success,
    ).toBe(true);

    expect(
      ClimateTelemetryPayloadSchema.safeParse({
        message_id: VALID_UUID,
        device_id: 'env-01',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        timestamp: VALID_TS,
        temperature_c: 99,
        humidity_pct: 58.2,
      }).success,
    ).toBe(false);
  });

  it('valida eventos door/stock, WebSocket y RabbitMQ', () => {
    expect(
      DoorStockEventPayloadSchema.safeParse({
        message_id: VALID_UUID,
        device_id: 'stock-01',
        site_id: 'SEDE-GYE',
        warehouse_id: 'BOD-GYE-TL',
        timestamp: VALID_TS,
        event_type: 'HOPPER_LEVEL',
        hopper_level_pct: 18.5,
      }).success,
    ).toBe(true);

    expect(
      WsEventSchema.safeParse({
        event: 'approval.updated',
        approval_id: 'APR-2027-0042',
        site_id: 'SEDE-MCH',
        status: 'APROBADA',
        verification_method: 'BIOMETRIC_PHYSICAL',
      }).success,
    ).toBe(true);

    expect(
      RabbitMqEnvelopeSchema.safeParse({
        event_id: VALID_UUID,
        event_type: 'iot.quarantine.triggered',
        occurred_at: VALID_TS,
        trace_id: 'trace-123',
        site_id: 'SEDE-MCH',
        aggregate_type: 'batch',
        aggregate_id: 'QR-DEMO-CONC-001',
        payload: { temp_c: 28 },
      }).success,
    ).toBe(true);
  });
});
