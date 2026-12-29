import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AuditorReadOnlyGuard } from '../../src/common/guards/auditor-readonly.guard';
import { InternalApiKeyGuard } from '../../src/common/guards/internal-api-key.guard';
import { RolesGuard } from '../../src/common/guards/roles.guard';
import { SiteScopeGuard } from '../../src/common/guards/site-scope.guard';
import { EnvService } from '../../src/config/env.service';

function makeContext(req: Record<string, unknown>): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('Security Guards (RBAC, Auditor, SiteScope, InternalApiKey)', () => {
  it('AuditorReadOnlyGuard bloquea mutaciones POST para AUDITOR', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector;
    const guard = new AuditorReadOnlyGuard(reflector);
    const ctx = makeContext({ method: 'POST', user: { role: Role.AUDITOR } });

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('AuditorReadOnlyGuard permite GET para AUDITOR', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector;
    const guard = new AuditorReadOnlyGuard(reflector);
    const ctx = makeContext({ method: 'GET', user: { role: Role.AUDITOR } });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('RolesGuard rechaza usuarios sin rol requerido', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([Role.SUPER_ADMIN]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const ctx = makeContext({ user: { role: Role.VENDEDOR_CRM } });

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('SiteScopeGuard bloquea acceso cross-sede SEDE-UIO -> SEDE-MCH', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector;
    const guard = new SiteScopeGuard(reflector);
    const ctx = makeContext({
      user: { role: Role.GERENTE_SEDE, siteId: 'SEDE-UIO' },
      query: { site: 'SEDE-MCH' },
      params: {},
      body: {},
    });

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('SiteScopeGuard permite acceso global a GERENTE_GENERAL', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector;
    const guard = new SiteScopeGuard(reflector);
    const ctx = makeContext({
      user: { role: Role.GERENTE_GENERAL, siteId: null },
      query: { site: 'SEDE-MCH' },
      params: {},
      body: {},
    });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('InternalApiKeyGuard valida clave interna en tiempo constante', () => {
    const env = { internalApiKey: 'super-secret-internal-key' } as EnvService;
    const guard = new InternalApiKeyGuard(env);

    expect(guard.canActivate(makeContext({ headers: { 'x-internal-api-key': 'super-secret-internal-key' } }))).toBe(true);
    expect(() => guard.canActivate(makeContext({ headers: { 'x-internal-api-key': 'wrong' } }))).toThrow(
      UnauthorizedException,
    );
    expect(() => guard.canActivate(makeContext({ headers: {} }))).toThrow(UnauthorizedException);
  });
});
