import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateRuleDto {
  @ApiPropertyOptional({ example: { tempMaxC: 19.0, humidityMaxPct: 65.0, consecutiveCount: 2, peakTempC: 25.0 } })
  @IsOptional()
  @IsObject()
  paramsJson?: Record<string, unknown>;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
