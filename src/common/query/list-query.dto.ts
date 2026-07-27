import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** @deprecated Use DEFAULT_PAGE_SIZE */
export const DEFAULT_LIMIT = DEFAULT_PAGE_SIZE;
/** @deprecated Use MAX_PAGE_SIZE */
export const MAX_LIMIT = MAX_PAGE_SIZE;

export const SORT_ORDERS = ['asc', 'desc'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

function trimSearch({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

/** Pagination/sort/search for endpoints that do not use the ParsedQuery pipe (e.g. admin tenants). */
export class ListQueryDto {
  @ApiPropertyOptional({ default: DEFAULT_PAGE, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: DEFAULT_PAGE_SIZE, minimum: 1, maximum: MAX_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize?: number;

  @ApiPropertyOptional({ description: 'Sort field (module-specific whitelist)' })
  @IsOptional()
  @IsString()
  sortBy?: string;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'desc' })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  sortDir?: SortOrder;

  @ApiPropertyOptional({ description: 'Case-insensitive search term' })
  @IsOptional()
  @IsString()
  @Transform(trimSearch)
  search?: string;
}
