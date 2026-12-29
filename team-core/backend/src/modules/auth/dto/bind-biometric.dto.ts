import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class BindBiometricDto {
  @ApiProperty({ example: 'EMP-GER-001' })
  @IsString()
  @MinLength(3)
  @MaxLength(64)
  employeeCode!: string;

  @ApiProperty({
    description: 'Hash SHA-256 del template biométrico. NUNCA enviar imágenes ni templates crudos.',
    example: 'sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
  })
  @IsString()
  @Matches(/^sha256:[a-f0-9]{64}$/, {
    message: 'templateHash debe cumplir el formato sha256:<64 hex chars>',
  })
  templateHash!: string;

  @ApiPropertyOptional({ example: 'bio-01' })
  @IsOptional()
  @IsString()
  deviceId?: string;
}
