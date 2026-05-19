import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsBoolean } from 'class-validator';

export class CreateFeatureDto {
  @ApiProperty({ example: 'advanced_search', description: 'Unique feature slug' })
  @IsString()
  @IsNotEmpty()
  slug: string;

  @ApiProperty({ example: 'Advanced Search', description: 'Feature display name' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Advanced product search with filters', required: false })
  @IsString()
  @IsOptional()
  description?: string;
}

export class UpdateFeatureDto {
  @ApiProperty({ example: 'Advanced Search', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ required: false })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

export class FeatureResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  description: string | null;

  @ApiProperty()
  is_active: boolean;

  @ApiProperty()
  created_at: Date;
}

export class TenantFeatureDto {
  @ApiProperty({ example: 1, description: 'Feature ID' })
  feature_id: number;

  @ApiProperty({ example: true, description: 'Is feature enabled for tenant' })
  is_enabled: boolean;
}

export class UpdateTenantFeaturesDto {
  @ApiProperty({ type: [TenantFeatureDto], description: 'Array of features to enable/disable' })
  features: TenantFeatureDto[];
}
