import { Role } from '@prisma/client';

export interface AuthUser {
  sub: string;
  email: string;
  fullName: string;
  role: Role;
  siteId: string | null;
  authSource: 'local' | 'oidc';
}

export const GLOBAL_SCOPE_ROLES: ReadonlySet<Role> = new Set([
  Role.SUPER_ADMIN,
  Role.GERENTE_GENERAL,
  Role.AUDITOR,
]);
