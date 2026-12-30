import type { Role, SiteId } from '@/types/api';

export const GLOBAL_ROLES: ReadonlySet<Role> = new Set<Role>([
  'SUPER_ADMIN',
  'GERENTE_GENERAL',
  'AUDITOR',
]);

export const DEMO_USERS: ReadonlyArray<{
  email: string;
  label: string;
  role: Role;
  siteId: SiteId | null;
  note: string;
}> = [
  {
    email: 'admin@aureakakao.ec',
    label: 'Admin Plataforma',
    role: 'SUPER_ADMIN',
    siteId: null,
    note: 'Global, Chaos Simulator, reglas dinámicas y biometría',
  },
  {
    email: 'gerencia@aureakakao.ec',
    label: 'Valeria Mendoza (GG)',
    role: 'GERENTE_GENERAL',
    siteId: null,
    note: 'Global, aprueba APR-2027-0042 y huella EMP-GER-001',
  },
  {
    email: 'gerente.mch@aureakakao.ec',
    label: 'Carlos Ortega (MCH)',
    role: 'GERENTE_SEDE',
    siteId: 'SEDE-MCH',
    note: 'Solo SEDE-MCH. Creador de OC-2027-0042 (SoD)',
  },
  {
    email: 'gerente.uio@aureakakao.ec',
    label: 'Sofía Paredes (UIO)',
    role: 'GERENTE_SEDE',
    siteId: 'SEDE-UIO',
    note: 'Solo SEDE-UIO. Prueba aislamiento cross-sede 403',
  },
  {
    email: 'bodega.mch@aureakakao.ec',
    label: 'Mateo Vera (Operador)',
    role: 'OPERADOR_BODEGA',
    siteId: 'SEDE-MCH',
    note: 'Solo SEDE-MCH. Recepciones SCM, lotes QR y kardex',
  },
  {
    email: 'ventas.mch@aureakakao.ec',
    label: 'Lucía Ramírez (CRM)',
    role: 'VENDEDOR_CRM',
    siteId: 'SEDE-MCH',
    note: 'Solo SEDE-MCH. CRM 360°, leads y ventas ERP',
  },
  {
    email: 'auditor@aureakakao.ec',
    label: 'Andrés Salazar (Auditor)',
    role: 'AUDITOR',
    siteId: null,
    note: 'Global solo lectura. Todo POST/PATCH devuelve 403',
  },
];

export const ROUTE_ACCESS: Record<string, ReadonlyArray<Role>> = {
  '/dashboard': ['SUPER_ADMIN', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'AUDITOR'],
  '/twin': ['SUPER_ADMIN', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'OPERADOR_BODEGA', 'VENDEDOR_CRM', 'AUDITOR'],
  '/approvals': ['SUPER_ADMIN', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'AUDITOR'],
  '/erp': ['SUPER_ADMIN', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'OPERADOR_BODEGA', 'VENDEDOR_CRM', 'AUDITOR'],
  '/scm': ['SUPER_ADMIN', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'OPERADOR_BODEGA', 'AUDITOR'],
  '/crm': ['SUPER_ADMIN', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'VENDEDOR_CRM', 'AUDITOR'],
  '/batches': ['SUPER_ADMIN', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'OPERADOR_BODEGA', 'VENDEDOR_CRM', 'AUDITOR'],
  '/settings/rules': ['SUPER_ADMIN', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'AUDITOR'],
  '/ai': ['SUPER_ADMIN', 'GERENTE_GENERAL', 'GERENTE_SEDE'],
  '/audit': ['SUPER_ADMIN', 'AUDITOR'],
  '/chaos': ['SUPER_ADMIN'],
  '/presentation': ['SUPER_ADMIN', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'OPERADOR_BODEGA', 'VENDEDOR_CRM', 'AUDITOR'],
};

export function isGlobalRole(role?: Role | null): boolean {
  return Boolean(role && GLOBAL_ROLES.has(role));
}

export function isReadOnlyAuditor(role?: Role | null): boolean {
  return role === 'AUDITOR';
}

export function getDefaultRoute(role: Role): string {
  switch (role) {
    case 'OPERADOR_BODEGA':
      return '/erp';
    case 'VENDEDOR_CRM':
      return '/crm';
    case 'AUDITOR':
      return '/audit';
    default:
      return '/dashboard';
  }
}

export function canAccessRoute(role: Role, pathname: string): boolean {
  if (pathname.startsWith('/batches/') || pathname.startsWith('/lote/')) return true;
  if (pathname === '/presentation') return true;
  const entry = Object.entries(ROUTE_ACCESS).find(
    ([route]) => pathname === route || pathname.startsWith(`${route}/`),
  );
  if (!entry) return true;
  return entry[1].includes(role);
}

export function canHydrateAlerts(role?: Role | null): boolean {
  if (!role) return false;
  return (
    role === 'SUPER_ADMIN' ||
    role === 'GERENTE_GENERAL' ||
    role === 'GERENTE_SEDE' ||
    role === 'AUDITOR'
  );
}

export function canUnblockDispatch(role?: Role | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'GERENTE_GENERAL';
}

export function canDecideApproval(role?: Role | null): boolean {
  return role === 'GERENTE_GENERAL' || role === 'GERENTE_SEDE';
}

export function canEditRules(role?: Role | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'GERENTE_GENERAL';
}

export function canEnrollBiometric(role?: Role | null): boolean {
  return role === 'SUPER_ADMIN';
}

export function canCreateSale(role?: Role | null): boolean {
  return (
    role === 'VENDEDOR_CRM' ||
    role === 'GERENTE_SEDE' ||
    role === 'GERENTE_GENERAL' ||
    role === 'SUPER_ADMIN'
  );
}

export function canCreatePurchaseOrder(role?: Role | null): boolean {
  return role === 'GERENTE_SEDE' || role === 'GERENTE_GENERAL';
}

export function canReceiveScm(role?: Role | null): boolean {
  return role === 'OPERADOR_BODEGA' || role === 'GERENTE_SEDE' || role === 'GERENTE_GENERAL';
}

export function canAdjustInventory(role?: Role | null): boolean {
  return (
    role === 'OPERADOR_BODEGA' ||
    role === 'GERENTE_SEDE' ||
    role === 'GERENTE_GENERAL' ||
    role === 'SUPER_ADMIN'
  );
}

export function canMutateCrm(role?: Role | null): boolean {
  return role === 'VENDEDOR_CRM' || role === 'GERENTE_SEDE' || role === 'GERENTE_GENERAL';
}

export function canViewUsers(role?: Role | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'GERENTE_GENERAL' || role === 'AUDITOR';
}

export function canAcknowledgeAlert(role?: Role | null): boolean {
  return (
    role === 'SUPER_ADMIN' ||
    role === 'GERENTE_GENERAL' ||
    role === 'GERENTE_SEDE' ||
    role === 'OPERADOR_BODEGA'
  );
}

export function canRequestQuarantineRelease(role?: Role | null): boolean {
  return (
    role === 'OPERADOR_BODEGA' ||
    role === 'GERENTE_SEDE' ||
    role === 'GERENTE_GENERAL' ||
    role === 'SUPER_ADMIN'
  );
}

export function canUpdateOpportunity(role?: Role | null): boolean {
  return (
    role === 'VENDEDOR_CRM' ||
    role === 'GERENTE_SEDE' ||
    role === 'GERENTE_GENERAL' ||
    role === 'SUPER_ADMIN'
  );
}
