import { IsInt, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AddToWishlistDto {
  @ApiProperty({ description: 'Product ID to add to wishlist' })
  @IsInt()
  @Type(() => Number)
  productId: number;

  @ApiPropertyOptional({ description: 'Optional variant ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  variantId?: number;
}

export class RemoveFromWishlistDto {
  @ApiProperty({ description: 'Product ID to remove from wishlist' })
  @IsInt()
  @Type(() => Number)
  productId: number;

  @ApiPropertyOptional({ description: 'Optional variant ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  variantId?: number;
}

export class ToggleWishlistDto {
  @ApiProperty({ description: 'Product ID to toggle in wishlist' })
  @IsInt()
  @Type(() => Number)
  productId: number;

  @ApiPropertyOptional({ description: 'Optional variant ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  variantId?: number;
}

export class WishlistQueryDto {
  @ApiPropertyOptional({ description: 'Page number', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Items per page', default: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  limit?: number = 20;
}

export class CheckWishlistDto {
  @ApiProperty({ description: 'Product ID to check' })
  @IsInt()
  @Type(() => Number)
  productId: number;

  @ApiPropertyOptional({ description: 'Optional variant ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  variantId?: number;
}
