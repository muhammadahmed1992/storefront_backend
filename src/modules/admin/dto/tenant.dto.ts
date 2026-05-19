import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsBoolean } from 'class-validator';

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

  @ApiProperty()
  created_at: Date | null;
}
