import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsIn } from 'class-validator';
import { TENANT_LIFECYCLE_STATUSES, TenantLifecycleFilter } from '@Common/utils/tenant-lifecycle';
import { ListQueryDto } from '@Common/query/list-query.dto';

export class CreateTenantDto {
  @ApiProperty({ example: 'My Store', description: 'Tenant display name' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'mystore', description: 'Unique storage key for tenant' })
  @IsString()
  @IsNotEmpty()
  storage_key: string;

  @ApiProperty({ example: 'mystore.example.com', description: 'Primary domain identifier for tenant' })
  @IsString()
  @IsNotEmpty()
  domain_identifier: string;

  @ApiProperty({ example: 'admin@mystore.com', description: 'Tenant admin email' })
  @IsString()
  @IsNotEmpty()
  admin_email: string;

  @ApiProperty({ example: 'Admin@123', description: 'Tenant admin password' })
  @IsString()
  @IsNotEmpty()
  admin_password: string;
}

export class UpdateTenantDto {
  @ApiProperty({ example: 'My Store', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ example: 'mystore.example.com', required: false })
  @IsString()
  @IsOptional()
  domain_identifier?: string;

  @ApiProperty({ required: false })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

export class TenantListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({
    enum: TENANT_LIFECYCLE_STATUSES,
    default: 'active',
    description: 'Filter tenants by lifecycle status',
  })
  @IsOptional()
  @IsIn(TENANT_LIFECYCLE_STATUSES)
  status?: (typeof TENANT_LIFECYCLE_STATUSES)[number];
}

export const TENANT_SORT_FIELDS = [
  'name',
  'created_at',
  'domain_identifier',
  'storage_key',
] as const;

export const TENANT_SEARCH_COLUMNS = [
  'name',
  'domain_identifier',
  'storage_key',
] as const;

export class TenantResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty()
  storage_key: string;

  @ApiProperty()
  domain_identifier: string;

  @ApiProperty()
  is_active: boolean | null;

  @ApiProperty({ nullable: true })
  deleted_at: Date | null;

  @ApiProperty({ enum: ['active', 'suspended', 'deleted'] })
  status: TenantLifecycleFilter;

  @ApiProperty()
  created_at: Date | null;
}
