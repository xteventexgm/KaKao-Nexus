import { timingSafeEqual } from 'crypto';
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { EnvService } from '../../config/env.service';

@Injectable()
export class InternalApiKeyGuard implements CanActivate {
  constructor(private readonly env: EnvService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const provided = req.headers['x-internal-api-key'];
    if (typeof provided !== 'string' || !provided) {
      throw new UnauthorizedException('Header x-internal-api-key requerido');
    }

    const expectedBuf = Buffer.from(this.env.internalApiKey, 'utf8');
    const providedBuf = Buffer.from(provided, 'utf8');

    if (expectedBuf.length !== providedBuf.length || !timingSafeEqual(expectedBuf, providedBuf)) {
      throw new UnauthorizedException('Clave interna inválida');
    }
    return true;
  }
}
