import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsDate,
  IsBoolean,
  IsOptional,
  IsIn,
  Min,
  IsArray,
  IsInt,
  ValidateIf,
  ArrayNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';

export const CAMPAIGN_TARGET_TYPES = [
  'store',
  'categories',
  'brands',
  'products',
  'variants',
] as const;

export type CampaignTargetType = (typeof CAMPAIGN_TARGET_TYPES)[number];

export class CreateCampaignDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'URL slug for storefront campaign pages' })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiPropertyOptional({ description: 'Hero/banner image relative path or URL' })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional({ description: 'Display priority (higher shown first)' })
  @IsOptional()
  @IsNumber()
  priority?: number;

  @ApiProperty({ enum: ['coupon', 'campaign', 'automatic_discount'] })
  @IsString()
  @IsIn(['coupon', 'campaign', 'automatic_discount'])
  type: string;

  @ApiPropertyOptional({ description: 'Required for coupon type, null for automatic discounts' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiProperty({ enum: ['percent', 'fixed_amount'] })
  @IsString()
  @IsIn(['percent', 'fixed_amount'])
  discountType: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  discountValue: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  minOrderAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxDiscountAmount?: number;

  @ApiProperty()
  @Type(() => Date)
  @IsDate()
  validFrom: Date;

  @ApiProperty()
  @Type(() => Date)
  @IsDate()
  validUntil: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ enum: CAMPAIGN_TARGET_TYPES, default: 'store' })
  @IsOptional()
  @IsString()
  @IsIn([...CAMPAIGN_TARGET_TYPES])
  targetType?: CampaignTargetType;

  @ApiPropertyOptional({ type: [Number] })
  @ValidateIf((dto) => dto.targetType === 'categories')
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  categoryIds?: number[];

  @ApiPropertyOptional({ type: [Number] })
  @ValidateIf((dto) => dto.targetType === 'brands')
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  brandIds?: number[];

  @ApiPropertyOptional({ type: [Number] })
  @ValidateIf((dto) => dto.targetType === 'products')
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  productIds?: number[];

  @ApiPropertyOptional({ type: [Number] })
  @ValidateIf((dto) => dto.targetType === 'variants')
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  variantIds?: number[];
}

export class UpdateCampaignDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  priority?: number;

  @ApiPropertyOptional({ enum: ['percent', 'fixed_amount'] })
  @IsOptional()
  @IsString()
  @IsIn(['percent', 'fixed_amount'])
  discountType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  discountValue?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  minOrderAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxDiscountAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  validFrom?: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  validUntil?: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ enum: CAMPAIGN_TARGET_TYPES })
  @IsOptional()
  @IsString()
  @IsIn([...CAMPAIGN_TARGET_TYPES])
  targetType?: CampaignTargetType;

  @ApiPropertyOptional({ type: [Number] })
  @ValidateIf((dto) => dto.targetType === 'categories')
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  categoryIds?: number[];

  @ApiPropertyOptional({ type: [Number] })
  @ValidateIf((dto) => dto.targetType === 'brands')
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  brandIds?: number[];

  @ApiPropertyOptional({ type: [Number] })
  @ValidateIf((dto) => dto.targetType === 'products')
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  productIds?: number[];

  @ApiPropertyOptional({ type: [Number] })
  @ValidateIf((dto) => dto.targetType === 'variants')
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  variantIds?: number[];
}

export class CampaignResponseDto {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priority: number;
  type: string;
  code: string | null;
  discountType: string;
  discountValue: string;
  minOrderAmount: string;
  maxDiscountAmount: string | null;
  validFrom: Date;
  validUntil: Date;
  isActive: boolean;
  status: string;
  deletedAt: Date | null;
  targetType: string;
  categoryIds: number[];
  brandIds: number[];
  productIds: number[];
  variantIds: number[];
  createdAt: Date;
}
