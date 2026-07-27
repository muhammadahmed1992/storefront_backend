import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AuthUserDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'admin@localhost' })
  email: string;

  @ApiPropertyOptional({ example: 'Jane' })
  firstName?: string | null;

  @ApiPropertyOptional({ example: 'Admin' })
  lastName?: string | null;

  @ApiProperty({ example: 'tenant_admin', enum: ['customer', 'tenant_admin', 'super_admin'] })
  role: string;

  @ApiProperty({ example: 2 })
  roleId: number;

  @ApiPropertyOptional({ example: 8 })
  tenantId?: number | null;

  @ApiProperty({ example: false })
  isPlatformAdmin: boolean;

  @ApiProperty({ 
    example: ['discounts', 'campaigns', 'promotions'], 
    description: 'Enabled platform features for this tenant',
    type: [String]
  })
  enabledFeatures: string[];
}

export class LoginResponseDto {
  @ApiProperty()
  message: string;

  @ApiProperty({ description: 'JWT for Authorization: Bearer (SPA)' })
  token: string;

  @ApiProperty({ type: AuthUserDto })
  user: AuthUserDto;
}
