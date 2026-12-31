import {
  canAcknowledgeAlert,
  canCreateSale,
  canDecideApprovals,
  canHydrateBackendAlerts,
  canReceiveScm,
  canRequestQuarantineRelease,
  canUnblockDispatch,
  canUseAiChat,
  canViewApprovals,
  canViewCrm,
  canViewDashboardKpis,
  getAppMode,
  getVisibleTabs,
  isGlobalRole,
} from '@/lib/rbac/permissions';

describe('RBAC permissions matrix (zero accidental 403)', () => {
  it('configures OPERADOR_BODEGA in OPERATOR mode without restricted endpoints', () => {
    expect(getAppMode('OPERADOR_BODEGA')).toBe('OPERATOR');
    expect(isGlobalRole('OPERADOR_BODEGA')).toBe(false);
    expect(canViewDashboardKpis('OPERADOR_BODEGA')).toBe(false);
    expect(canHydrateBackendAlerts('OPERADOR_BODEGA')).toBe(true);
    expect(canAcknowledgeAlert('OPERADOR_BODEGA')).toBe(true);
    expect(canRequestQuarantineRelease('OPERADOR_BODEGA')).toBe(true);
    expect(canReceiveScm('OPERADOR_BODEGA')).toBe(true);
    expect(canViewApprovals('OPERADOR_BODEGA')).toBe(false);
    expect(canDecideApprovals('OPERADOR_BODEGA')).toBe(false);
    expect(canUseAiChat('OPERADOR_BODEGA')).toBe(false);
    expect(canUnblockDispatch('OPERADOR_BODEGA')).toBe(false);
    expect(getVisibleTabs('OPERADOR_BODEGA')).toEqual(['kpis', 'alerts', 'qr', 'receive']);
  });

  it('configures VENDEDOR_CRM in COMMERCIAL mode strictly scoped', () => {
    expect(getAppMode('VENDEDOR_CRM')).toBe('COMMERCIAL');
    expect(canViewDashboardKpis('VENDEDOR_CRM')).toBe(false);
    expect(canHydrateBackendAlerts('VENDEDOR_CRM')).toBe(true);
    expect(canAcknowledgeAlert('VENDEDOR_CRM')).toBe(false);
    expect(canRequestQuarantineRelease('VENDEDOR_CRM')).toBe(false);
    expect(canReceiveScm('VENDEDOR_CRM')).toBe(false);
    expect(canViewApprovals('VENDEDOR_CRM')).toBe(false);
    expect(canUseAiChat('VENDEDOR_CRM')).toBe(false);
    expect(canViewCrm('VENDEDOR_CRM')).toBe(true);
    expect(canCreateSale('VENDEDOR_CRM')).toBe(true);
    expect(getVisibleTabs('VENDEDOR_CRM')).toEqual(['kpis', 'alerts', 'qr']);
  });

  it('configures AUDITOR strictly read-only', () => {
    expect(getAppMode('AUDITOR')).toBe('AUDITOR');
    expect(isGlobalRole('AUDITOR')).toBe(true);
    expect(canViewDashboardKpis('AUDITOR')).toBe(true);
    expect(canHydrateBackendAlerts('AUDITOR')).toBe(true);
    expect(canAcknowledgeAlert('AUDITOR')).toBe(false);
    expect(canRequestQuarantineRelease('AUDITOR')).toBe(false);
    expect(canViewApprovals('AUDITOR')).toBe(true);
    expect(canDecideApprovals('AUDITOR')).toBe(false);
    expect(canReceiveScm('AUDITOR')).toBe(false);
    expect(canUseAiChat('AUDITOR')).toBe(false);
    expect(canCreateSale('AUDITOR')).toBe(false);
    expect(getVisibleTabs('AUDITOR')).toEqual(['kpis', 'alerts', 'qr', 'approvals']);
  });

  it('configures GERENTE_GENERAL with full executive capabilities', () => {
    expect(getAppMode('GERENTE_GENERAL')).toBe('EXECUTIVE');
    expect(isGlobalRole('GERENTE_GENERAL')).toBe(true);
    expect(canViewDashboardKpis('GERENTE_GENERAL')).toBe(true);
    expect(canReceiveScm('GERENTE_GENERAL')).toBe(true);
    expect(canDecideApprovals('GERENTE_GENERAL')).toBe(true);
    expect(canUseAiChat('GERENTE_GENERAL')).toBe(true);
    expect(canUnblockDispatch('GERENTE_GENERAL')).toBe(true);
    expect(getVisibleTabs('GERENTE_GENERAL')).toEqual([
      'kpis',
      'alerts',
      'qr',
      'receive',
      'approvals',
      'ai',
    ]);
  });

  it('prevents SUPER_ADMIN from calling SCM reception or approval decide', () => {
    expect(canReceiveScm('SUPER_ADMIN')).toBe(false);
    expect(canDecideApprovals('SUPER_ADMIN')).toBe(false);
    expect(canAcknowledgeAlert('SUPER_ADMIN')).toBe(true);
    expect(canRequestQuarantineRelease('SUPER_ADMIN')).toBe(true);
    expect(canUnblockDispatch('SUPER_ADMIN')).toBe(true);
    expect(canUseAiChat('SUPER_ADMIN')).toBe(true);
  });
});
