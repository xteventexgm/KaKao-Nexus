import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../types/auth-user.interface';

/**
 * Aislamiento estricto por sede:
 * Los usuarios con rol restringido a sede reciben 403 si intentan consultar o mutar
 * recursos de otra sede vía query (`site`, `site_id`, `siteId`), params (`siteId`) o body (`siteId`, `site_id`).
 */
@Injectable()
export class SiteScopeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const user = req.user;
    if (!user || GLOBAL_SCOPE_ROLES.has(user.role)) {
      return true;
    }

    if (!user.siteId) {
      throw new ForbiddenException('El usuario no tiene una sede asignada');
    }

    const candidateSiteIds = [
      req.query?.site,
      req.query?.site_id,
      req.query?.siteId,
      req.params?.siteId,
      typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>).siteId : undefined,
      typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>).site_id : undefined,
    ]
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => v.trim());

    for (const targetSiteId of candidateSiteIds) {
      if (targetSiteId !== user.siteId) {
        throw new ForbiddenException(
          `Acceso cross-sede denegado: tu usuario pertenece a ${user.siteId} y no puede acceder a ${targetSiteId}`,
        );
      }
    }

    return true;
  }
}
