import { IsInt, IsOptional, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@Common/query/list-query.dto';

export class AddToWishlistDto {
  @ApiProperty({ description: 'Product ID to add to wishlist' })
  @IsInt()
  @Type(() => Number)
  productId: number;

  @ApiPropertyOptional({ description: 'Optional variant ID snapshot' })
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

  @ApiPropertyOptional({ description: 'Optional variant ID snapshot' })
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

  @ApiPropertyOptional({ description: 'Items per page', default: DEFAULT_PAGE_SIZE })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  @Type(() => Number)
  limit?: number = DEFAULT_PAGE_SIZE;
}
