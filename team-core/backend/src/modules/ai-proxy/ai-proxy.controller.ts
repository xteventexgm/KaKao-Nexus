import { Body, Controller, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { AiProxyService } from './ai-proxy.service';

export class AiChatDto {
  @ApiProperty({ example: '¿Cuántos lotes están en cuarentena en mi sede?' })
  @IsString()
  @MinLength(2)
  @MaxLength(1000)
  question!: string;
}

@ApiTags('AI Proxy (Circuit Breaker)')
@ApiBearerAuth()
@Controller('ai')
export class AiProxyController {
  constructor(private readonly aiProxyService: AiProxyService) {}

  @Post('chat')
  @Roles(Role.GERENTE_GENERAL, Role.GERENTE_SEDE, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Proxy seguro hacia ai-assistant-svc con timeout 4s y degradación controlada 503' })
  async chat(
    @Body() dto: AiChatDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.aiProxyService.chat(
      dto.question,
      actor,
      req.headers.authorization,
      req.traceId,
    );
  }
}
