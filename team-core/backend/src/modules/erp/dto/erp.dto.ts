import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';

export class CreateProductDto {
  @ApiProperty({ example: 'CAC-POW-001' })
  @IsString()
  @MinLength(3)
  sku!: string;

  @ApiProperty({ example: 'Cacao en Polvo Alcalino' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ example: 'DERIVADOS' })
  @IsString()
  category!: string;

  @ApiPropertyOptional({ default: 'KG' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiProperty({ example: 5.5 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  unitCostUsd!: number;

  @ApiProperty({ example: 10.5 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  unitPriceUsd!: number;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minStockQty?: number;
}

export class CreateBatchDto {
  @ApiProperty()
  @IsString()
  productId!: string;

  @ApiProperty({ example: 'QR-MCH-2027-010' })
  @IsString()
  @MinLength(4)
  qrCode!: string;

  @ApiProperty({ example: 'Finca La Esperanza — El Oro' })
  @IsString()
  originFarm!: string;

  @ApiProperty({ example: '2026-12-01' })
  @IsDateString()
  harvestDate!: string;

  @ApiPropertyOptional({ example: '2028-12-01' })
  @IsOptional()
  @IsDateString()
  expiryDate?: string;
}
