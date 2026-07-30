import { IsInt, IsOptional, IsString, Min, Max, MinLength, MaxLength, IsIn, IsArray } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateReviewDto {
  @ApiProperty({ description: 'Product ID to review' })
  @IsInt()
  @Type(() => Number)
  productId: number;

  @ApiProperty({ description: 'Rating (1-5)', minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  @Type(() => Number)
  rating: number;

  @ApiProperty({ description: 'Review comment' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  comment: string;
}

export class UpdateReviewDto {
  @ApiPropertyOptional({ description: 'Rating (1-5)', minimum: 1, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  @Type(() => Number)
  rating?: number;

  @ApiPropertyOptional({ description: 'Review comment' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  comment?: string;
}

export class ReviewQueryDto {
  @ApiPropertyOptional({ description: 'Page number', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Items per page', default: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  @Type(() => Number)
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Sort by',
    enum: ['newest', 'oldest', 'highest', 'lowest'],
  })
  @IsOptional()
  @IsIn(['newest', 'oldest', 'highest', 'lowest'])
  sortBy?: 'newest' | 'oldest' | 'highest' | 'lowest' = 'newest';

  @ApiPropertyOptional({ description: 'Filter by star rating (1-5)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  @Type(() => Number)
  rating?: number;
}

export class AdminReviewQueryDto extends ReviewQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: ['pending', 'approved', 'rejected', 'hidden'],
  })
  @IsOptional()
  @IsIn(['pending', 'approved', 'rejected', 'hidden'])
  status?: 'pending' | 'approved' | 'rejected' | 'hidden';

  @ApiPropertyOptional({ description: 'Filter by product ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  productId?: number;

  @ApiPropertyOptional({ description: 'Search in review content' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  search?: string;
}

export class UpdateReviewStatusDto {
  @ApiProperty({
    description: 'New status',
    enum: ['pending', 'approved', 'rejected', 'hidden'],
  })
  @IsIn(['pending', 'approved', 'rejected', 'hidden'])
  status: 'pending' | 'approved' | 'rejected' | 'hidden';
}

export class BulkReviewActionDto {
  @ApiProperty({ description: 'Review IDs', type: [Number] })
  @IsArray()
  @IsInt({ each: true })
  @Type(() => Number)
  ids: number[];
}

export class BulkUpdateStatusDto extends BulkReviewActionDto {
  @ApiProperty({
    description: 'New status',
    enum: ['pending', 'approved', 'rejected', 'hidden'],
  })
  @IsIn(['pending', 'approved', 'rejected', 'hidden'])
  status: 'pending' | 'approved' | 'rejected' | 'hidden';
}
