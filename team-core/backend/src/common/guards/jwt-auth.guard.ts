import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { EnvService } from '../../config/env.service';
import { AuthUser } from '../types/auth-user.interface';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private remoteJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly env: EnvService,
  ) {
    if (this.env.oidcIssuerUrl) {
      this.remoteJwks = createRemoteJWKSet(
        new URL(`${this.env.oidcIssuerUrl}/protocol/openid-connect/certs`),
      );
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = this.extractBearerToken(request);
    if (!token) {
      throw new UnauthorizedException('Token Bearer requerido');
    }

    // 1. Intento de validación local JWT (HS256)
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        email: string;
        fullName?: string;
        role: Role;
        siteId?: string | null;
      }>(token, { secret: this.env.jwtSecret });

      request.user = {
        sub: payload.sub,
        email: payload.email,
        fullName: payload.fullName ?? payload.email,
        role: payload.role,
        siteId: payload.siteId ?? null,
        authSource: 'local',
      };
      return true;
    } catch {
      // Continuar a verificación OIDC/JWKS si está configurado
    }

    // 2. Fallback a validación OIDC/JWKS remoto
    if (this.remoteJwks && this.env.oidcIssuerUrl) {
      try {
        const { payload } = await jwtVerify(token, this.remoteJwks, {
          issuer: this.env.oidcIssuerUrl,
        });
        const role = (payload.role as Role | undefined) ?? Role.AUDITOR;
        request.user = {
          sub: String(payload.sub ?? ''),
          email: String(payload.email ?? ''),
          fullName: String(payload.name ?? payload.email ?? ''),
          role,
          siteId: (payload.site_id as string | undefined) ?? null,
          authSource: 'oidc',
        };
        return true;
      } catch {
        throw new UnauthorizedException('Token OIDC inválido o expirado');
      }
    }

    throw new UnauthorizedException('Token JWT inválido o expirado');
  }

  private extractBearerToken(request: Request): string | null {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authHeader.slice(7).trim() || null;
  }
}
