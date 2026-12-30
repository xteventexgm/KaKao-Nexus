import { Body, Controller, Delete, Get, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { AuthService } from './auth.service';
import { BindBiometricDto } from './dto/bind-biometric.dto';
import { LoginDto, RefreshTokenDto } from './dto/login.dto';
import { RegisterPushTokenDto, UnregisterPushTokenDto } from './dto/push-token.dto';

@ApiTags('Auth & Users')
@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('auth/login')
  @ApiOperation({ summary: 'Iniciar sesión (emite JWT local; compatible con OIDC/JWKS)' })
  async login(@Body() dto: LoginDto, @Req() req: Request & { traceId?: string }) {
    return this.authService.login(dto.email, dto.password, req.ip, req.traceId);
  }

  @Public()
  @Post('auth/refresh')
  @ApiOperation({ summary: 'Renovar access token usando refresh token' })
  async refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @ApiBearerAuth()
  @Get('users/me')
  @ApiOperation({ summary: 'Obtener perfil del usuario autenticado' })
  async getMe(@CurrentUser() user: AuthUser) {
    return this.authService.getMe(user.sub);
  }

  @ApiBearerAuth()
  @Post('users/me/push-token')
  @ApiOperation({ summary: 'Registrar token de notificación push Expo (Android/iOS)' })
  async registerPushToken(
    @CurrentUser() user: AuthUser,
    @Body() dto: RegisterPushTokenDto,
  ) {
    return this.authService.registerPushToken(user.sub, dto);
  }

  @ApiBearerAuth()
  @Delete('users/me/push-token')
  @ApiOperation({ summary: 'Eliminar token push Expo al cerrar sesión' })
  async unregisterPushToken(
    @CurrentUser() user: AuthUser,
    @Body() dto: UnregisterPushTokenDto,
  ) {
    return this.authService.unregisterPushToken(user.sub, dto.token);
  }

  @ApiBearerAuth()
  @Get('users')
  @Roles(Role.SUPER_ADMIN, Role.GERENTE_GENERAL, Role.AUDITOR)
  @ApiOperation({ summary: 'Listar usuarios del sistema (sin exponer hashes)' })
  async listUsers() {
    return this.authService.listUsers();
  }

  @ApiBearerAuth()
  @Post('users/:id/biometric')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Vincular hash biométrico SHA-256 (sin imagen ni template crudo)' })
  async bindBiometric(
    @Param('id') userId: string,
    @Body() dto: BindBiometricDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.authService.bindBiometric(userId, dto, actor, req.ip, req.traceId);
  }
}
