import React from 'react';
import { render } from '@testing-library/react-native';
import { StatusPill } from '@/components/ui/StatusPill';
import { KpiTile } from '@/modules/kpis/KpiTile';
import { ApprovalCard } from '@/modules/approvals/ApprovalCard';
import { AiDegradedCard } from '@/modules/ai/AiDegradedCard';
import { ThemeProvider } from '@/theme/theme-context';

function wrap(node: React.ReactElement) {
  return <ThemeProvider>{node}</ThemeProvider>;
}

describe('Core UI components', () => {
  it('renders StatusPill safely', () => {
    const { getByText } = render(wrap(<StatusPill label="DISPONIBLE" tone="optimal" dot mono />));
    expect(getByText('DISPONIBLE')).toBeTruthy();
  });

  it('renders KpiTile formatted with tabular values', () => {
    const { getByText } = render(
      wrap(
        <KpiTile
          highlighted
          kpi={{
            code: 'KPI-09',
            name: 'Integridad Climática (IoT)',
            value: 99.2,
            target: 98.5,
            unit: '%',
            status: 'VERDE',
            origin: 'IoT TimescaleDB',
          }}
        />,
      ),
    );
    expect(getByText('KPI-09')).toBeTruthy();
    expect(getByText('99.2%')).toBeTruthy();
  });

  it('renders KpiTile as Sin datos when hasData is false (H-02)', () => {
    const { getByText, queryByText } = render(
      wrap(
        <KpiTile
          kpi={{
            code: 'KPI-09',
            name: 'Integridad Climática (IoT)',
            value: 0,
            target: 98.5,
            unit: '%',
            status: 'AMBAR',
            origin: 'IoT TimescaleDB',
            hasData: false,
            denominator: 0,
            note: 'Sin lecturas en iot.telemetry_climate',
          }}
        />,
      ),
    );
    expect(getByText('SIN DATOS')).toBeTruthy();
    expect(getByText('Sin datos')).toBeTruthy();
    expect(getByText('Sin lecturas en iot.telemetry_climate')).toBeTruthy();
    expect(queryByText('0.0%')).toBeNull();
  });

  it('renders ApprovalCard SoD block when creator matches current user', () => {
    const { getByText, queryByText } = render(
      wrap(
        <ApprovalCard
          item={{
            id: 'apr-1',
            approvalCode: 'APR-2027-0042',
            siteId: 'SEDE-MCH',
            approvalType: 'ORDEN_COMPRA',
            entityType: 'purchase_orders',
            entityId: 'po-1',
            amountUsd: 4800,
            reason: 'OC > USD 2,000',
            requestedBy: 'user-mch',
            decidedBy: null,
            status: 'PENDIENTE',
            verificationMethod: null,
            decisionNote: null,
            decidedAt: null,
            createdAt: '2027-01-04T10:00:00.000Z',
          }}
          currentUserId="user-mch"
          canDecide
          onPressApprove={jest.fn()}
          onPressReject={jest.fn()}
        />,
      ),
    );

    expect(getByText('APR-2027-0042')).toBeTruthy();
    expect(getByText(/SoD activa/i)).toBeTruthy();
    expect(queryByText('Aprobar (Móvil)')).toBeNull();
  });

  it('renders ApprovalCard live biometric override badge', () => {
    const { getByText } = render(
      wrap(
        <ApprovalCard
          item={{
            id: 'apr-1',
            approvalCode: 'APR-2027-0042',
            siteId: 'SEDE-MCH',
            approvalType: 'ORDEN_COMPRA',
            entityType: 'purchase_orders',
            entityId: 'po-1',
            amountUsd: 4800,
            reason: 'OC > USD 2,000',
            requestedBy: 'user-mch',
            decidedBy: null,
            status: 'PENDIENTE',
            verificationMethod: null,
            decisionNote: null,
            decidedAt: null,
            createdAt: '2027-01-04T10:00:00.000Z',
          }}
          liveOverride={{
            approvalId: 'APR-2027-0042',
            status: 'APROBADA',
            verificationMethod: 'BIOMETRIC_PHYSICAL',
          }}
          currentUserId="user-gg"
          canDecide
          onPressApprove={jest.fn()}
          onPressReject={jest.fn()}
        />,
      ),
    );

    expect(getByText('HUELLA VERIFICADA')).toBeTruthy();
    expect(getByText(/bio-01/i)).toBeTruthy();
  });

  it('renders AiDegradedCard with cachedKpis on 503', () => {
    const { getByText } = render(
      wrap(
        <AiDegradedCard
          payload={{
            fallback: true,
            reason: 'CIRCUIT_OPEN',
            circuitState: 'OPEN',
            message: 'Asistente IA en contingencia.',
            trace_id: 'tr-1234',
            cachedKpis: {
              scope: 'SEDE-MCH',
              generated_at: '2027-01-04T10:00:00.000Z',
              cached: true,
              kpis: [
                { code: 'KPI-01', name: 'Ingresos', value: 12500, target: 85000, unit: 'USD', status: 'ROJO', origin: 'ERP' },
              ],
            },
          }}
        />,
      ),
    );

    expect(getByText(/Modo Contingencia IA/i)).toBeTruthy();
    expect(getByText('Circuit OPEN')).toBeTruthy();
    expect(getByText('KPI-01')).toBeTruthy();
    expect(getByText('12500 USD')).toBeTruthy();
  });
});
