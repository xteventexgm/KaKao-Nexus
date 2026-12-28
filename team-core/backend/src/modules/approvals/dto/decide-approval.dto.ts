import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ApprovalStatus, VerificationMethod } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class DecideApprovalDto {
  @ApiProperty({ enum: [ApprovalStatus.APROBADA, ApprovalStatus.RECHAZADA] })
  @IsEnum([ApprovalStatus.APROBADA, ApprovalStatus.RECHAZADA])
  decision!: 'APROBADA' | 'RECHAZADA';

  @ApiPropertyOptional({ enum: [VerificationMethod.WEB, VerificationMethod.MOBILE], default: VerificationMethod.WEB })
  @IsOptional()
  @IsEnum([VerificationMethod.WEB, VerificationMethod.MOBILE])
  verificationMethod?: 'WEB' | 'MOBILE';

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  decisionNote?: string;
}
