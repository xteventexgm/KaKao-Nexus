export type Role =
  | 'SUPER_ADMIN'
  | 'GERENTE_GENERAL'
  | 'GERENTE_SEDE'
  | 'OPERADOR_BODEGA'
  | 'VENDEDOR_CRM'
  | 'AUDITOR';

export type SiteId = 'SEDE-MCH' | 'SEDE-GYE' | 'SEDE-UIO';

export type AppMode = 'OPERATOR' | 'EXECUTIVE' | 'COMMERCIAL' | 'AUDITOR';

export type TabKey = 'kpis' | 'alerts' | 'qr' | 'receive' | 'approvals' | 'ai';

export const GLOBAL_ROLES: ReadonlySet<Role> = new Set<Role>([
  'SUPER_ADMIN',
  'GERENTE_GENERAL',
  'AUDITOR',
]);

export const DASHBOARD_KPI_ROLES: ReadonlySet<Role> = new Set<Role>([
  'SUPER_ADMIN',
  'GERENTE_GENERAL',
  'GERENTE_SEDE',
  'AUDITOR',
]);

export const SCM_VIEW_ROLES: ReadonlySet<Role> = new Set<Role>([
  'SUPER_ADMIN',
  'GERENTE_GENERAL',
  'GERENTE_SEDE',
  'OPERADOR_BODEGA',
  'AUDITOR',
]);

export const SCM_RECEIVE_ROLES: ReadonlySet<Role> = new Set<Role>([
  'OPERADOR_BODEGA',
  'GERENTE_SEDE',
  'GERENTE_GENERAL',
]);

export const APPROVALS_VIEW_ROLES: ReadonlySet<Role> = new Set<Role>([
  'SUPER_ADMIN',
  'GERENTE_GENERAL',
  'GERENTE_SEDE',
  'AUDITOR',
]);

export const APPROVALS_DECIDE_ROLES: ReadonlySet<Role> = new Set<Role>([
  'GERENTE_GENERAL',
  'GERENTE_SEDE',
]);

export const AI_CHAT_ROLES: ReadonlySet<Role> = new Set<Role>([
  'SUPER_ADMIN',
  'GERENTE_GENERAL',
  'GERENTE_SEDE',
]);

export const UNBLOCK_DISPATCH_ROLES: ReadonlySet<Role> = new Set<Role>([
  'SUPER_ADMIN',
  'GERENTE_GENERAL',
]);

export const CRM_VIEW_ROLES: ReadonlySet<Role> = new Set<Role>([
  'VENDEDOR_CRM',
  'GERENTE_SEDE',
  'GERENTE_GENERAL',
  'SUPER_ADMIN',
  'AUDITOR',
]);

export const SALE_CREATE_ROLES: ReadonlySet<Role> = new Set<Role>([
  'VENDEDOR_CRM',
  'GERENTE_SEDE',
  'GERENTE_GENERAL',
  'SUPER_ADMIN',
]);

export const ACKNOWLEDGE_ALERT_ROLES: ReadonlySet<Role> = new Set<Role>([
  'SUPER_ADMIN',
  'GERENTE_GENERAL',
  'GERENTE_SEDE',
  'OPERADOR_BODEGA',
]);

export const REQUEST_QUARANTINE_RELEASE_ROLES: ReadonlySet<Role> = new Set<Role>([
  'OPERADOR_BODEGA',
  'GERENTE_SEDE',
  'GERENTE_GENERAL',
  'SUPER_ADMIN',
]);

export function getAppMode(role: Role): AppMode {
  if (role === 'OPERADOR_BODEGA') return 'OPERATOR';
  if (role === 'VENDEDOR_CRM') return 'COMMERCIAL';
  if (role === 'AUDITOR') return 'AUDITOR';
  return 'EXECUTIVE';
}

export function getModeLabel(mode: AppMode): string {
  switch (mode) {
    case 'OPERATOR':
      return 'Modo Operador';
    case 'COMMERCIAL':
      return 'Modo Comercial';
    case 'AUDITOR':
      return 'Modo Auditor (Solo Lectura)';
    default:
      return 'Modo Ejecutivo';
  }
}

export function isGlobalRole(role: Role): boolean {
  return GLOBAL_ROLES.has(role);
}

export function canViewDashboardKpis(role: Role): boolean {
  return DASHBOARD_KPI_ROLES.has(role);
}

/**
 * Actualizado con PR #6: GET /api/v1/alerts está habilitado para todos los roles
 * autenticados y el backend filtra automáticamente por siteId.
 */
export function canHydrateBackendAlerts(_role: Role): boolean {
  return true;
}

export function canAcknowledgeAlert(role: Role): boolean {
  return ACKNOWLEDGE_ALERT_ROLES.has(role);
}

export function canRequestQuarantineRelease(role: Role): boolean {
  return REQUEST_QUARANTINE_RELEASE_ROLES.has(role);
}

export function canViewScm(role: Role): boolean {
  return SCM_VIEW_ROLES.has(role);
}

export function canReceiveScm(role: Role): boolean {
  return SCM_RECEIVE_ROLES.has(role);
}

export function canViewApprovals(role: Role): boolean {
  return APPROVALS_VIEW_ROLES.has(role);
}

export function canDecideApprovals(role: Role): boolean {
  return APPROVALS_DECIDE_ROLES.has(role);
}

export function canUseAiChat(role: Role): boolean {
  return AI_CHAT_ROLES.has(role);
}

export function canUnblockDispatch(role: Role): boolean {
  return UNBLOCK_DISPATCH_ROLES.has(role);
}

export function canViewCrm(role: Role): boolean {
  return CRM_VIEW_ROLES.has(role);
}

export function canCreateSale(role: Role): boolean {
  return SALE_CREATE_ROLES.has(role);
}

export function getVisibleTabs(role: Role): TabKey[] {
  const tabs: TabKey[] = ['kpis', 'alerts', 'qr'];
  if (canReceiveScm(role)) {
    tabs.push('receive');
  }
  if (canViewApprovals(role)) {
    tabs.push('approvals');
  }
  if (canUseAiChat(role)) {
    tabs.push('ai');
  }
  return tabs;
}

export function getPrimaryTabLabel(role: Role): string {
  const mode = getAppMode(role);
  if (mode === 'OPERATOR') return 'Bóvedas';
  if (mode === 'COMMERCIAL') return 'Comercial';
  return 'KPIs';
}

export function getRoleShortLabel(role: Role): string {
  switch (role) {
    case 'SUPER_ADMIN':
      return 'Super Admin';
    case 'GERENTE_GENERAL':
      return 'Gerente General';
    case 'GERENTE_SEDE':
      return 'Gerente de Sede';
    case 'OPERADOR_BODEGA':
      return 'Operador Bodega';
    case 'VENDEDOR_CRM':
      return 'Vendedor CRM';
    case 'AUDITOR':
      return 'Auditor';
  }
}
