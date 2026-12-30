import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { EnvService } from '../../config/env.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/types/auth-user.interface';
import { BindBiometricDto } from './dto/bind-biometric.dto';
import { RegisterPushTokenDto } from './dto/push-token.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly env: EnvService,
    private readonly auditService: AuditService,
  ) {}

  async login(email: string, password: string, ip?: string, traceId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: { biometric: { select: { employeeCode: true, isActive: true } } },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const tokens = await this.issueTokens({
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      siteId: user.siteId,
      authSource: 'local',
    });

    await this.auditService
      .record({
        actorId: user.id,
        role: user.role,
        siteId: user.siteId,
        action: 'AUTH_LOGIN',
        entityType: 'users',
        entityId: user.id,
        ip,
        traceId,
      })
      .catch(() => undefined);

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        siteId: user.siteId,
        hasBiometric: Boolean(user.biometric?.isActive),
      },
    };
  }

  async refresh(refreshToken: string) {
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        type?: string;
      }>(refreshToken, { secret: this.env.jwtSecret });

      if (payload.type !== 'refresh') {
        throw new UnauthorizedException('Refresh token inválido');
      }

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });
      if (!user || !user.isActive) {
        throw new UnauthorizedException('Usuario inactivo');
      }

      return this.issueTokens({
        sub: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        siteId: user.siteId,
        authSource: 'local',
      });
    } catch {
      throw new UnauthorizedException('Refresh token inválido o expirado');
    }
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        siteId: true,
        isActive: true,
        site: { select: { id: true, name: true, city: true } },
        biometric: { select: { employeeCode: true, deviceId: true, isActive: true, enrolledAt: true } },
      },
    });
    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }
    return user;
  }

  async listUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        siteId: true,
        isActive: true,
        createdAt: true,
        biometric: { select: { employeeCode: true, deviceId: true, isActive: true } },
      },
      orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
    });
  }

  async bindBiometric(
    targetUserId: string,
    dto: BindBiometricDto,
    actor: AuthUser,
    ip?: string,
    traceId?: string,
  ) {
    const target = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!target) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const biometric = await this.prisma.userBiometric.upsert({
      where: { userId: targetUserId },
      update: {
        employeeCode: dto.employeeCode,
        templateHash: dto.templateHash,
        deviceId: dto.deviceId ?? 'bio-01',
        isActive: true,
      },
      create: {
        userId: targetUserId,
        employeeCode: dto.employeeCode,
        templateHash: dto.templateHash,
        deviceId: dto.deviceId ?? 'bio-01',
        isActive: true,
      },
      select: {
        id: true,
        userId: true,
        employeeCode: true,
        deviceId: true,
        isActive: true,
        enrolledAt: true,
      },
    });

    await this.auditService.record({
      actorId: actor.sub,
      role: actor.role,
      siteId: target.siteId,
      action: 'BIOMETRIC_ENROLLED',
      entityType: 'user_biometrics',
      entityId: biometric.id,
      afterJson: {
        userId: targetUserId,
        employeeCode: biometric.employeeCode,
        deviceId: biometric.deviceId,
      },
      ip,
      traceId,
    });

    return biometric;
  }

  async registerPushToken(userId: string, dto: RegisterPushTokenDto) {
    return this.prisma.userPushToken.upsert({
      where: { expoPushToken: dto.token },
      update: { userId, platform: dto.platform },
      create: { userId, expoPushToken: dto.token, platform: dto.platform },
      select: { id: true, platform: true, expoPushToken: true, updatedAt: true },
    });
  }

  async unregisterPushToken(userId: string, token: string) {
    const result = await this.prisma.userPushToken.deleteMany({
      where: { userId, expoPushToken: token },
    });
    return { removed: result.count > 0, count: result.count };
  }

  private async issueTokens(user: AuthUser) {
    const accessPayload = {
      sub: user.sub,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      siteId: user.siteId,
    };

    const accessToken = await this.jwtService.signAsync(accessPayload, {
      secret: this.env.jwtSecret,
      expiresIn: this.env.jwtExpiresIn as never,
    });

    const refreshToken = await this.jwtService.signAsync(
      { sub: user.sub, type: 'refresh' },
      { secret: this.env.jwtSecret, expiresIn: '7d' },
    );

    return { accessToken, refreshToken, tokenType: 'Bearer' };
  }
}
