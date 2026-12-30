import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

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

export class SaleItemDto {
  @ApiProperty({ example: 'BOD-MCH-A' })
  @IsString()
  warehouseId!: string;

  @ApiProperty({ description: 'ID del lote o código QR' })
  @IsString()
  batchId!: string;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.001)
  qty!: number;
}

export class CreateSaleDto {
  @ApiProperty({ example: 'SEDE-MCH' })
  @IsString()
  siteId!: string;

  @ApiProperty({ description: 'ID o código del cliente' })
  @IsString()
  customerId!: string;

  @ApiProperty({ type: [SaleItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  items!: SaleItemDto[];
}

export class CreateAdjustmentDto {
  @ApiProperty({ example: 'BOD-MCH-A' })
  @IsString()
  warehouseId!: string;

  @ApiProperty()
  @IsString()
  batchId!: string;

  @ApiProperty({ description: 'Delta negativo para merma, positivo para ajuste', example: -2 })
  @Type(() => Number)
  @IsNumber()
  qtyDelta!: number;

  @ApiProperty({ example: 'Merma por humedad detectada en inspección' })
  @IsString()
  @MinLength(3)
  reason!: string;
}

export class RequestReleaseDto {
  @ApiProperty({ example: 'Inspección de calidad aprobada: lote apto para despacho' })
  @IsString()
  @MinLength(5)
  reason!: string;
}
