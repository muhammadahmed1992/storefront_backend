import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PageMetaDto {
  @ApiProperty({ description: 'Current page number', example: 1 })
  pageNumber: number;

  @ApiProperty({ description: 'Number of items per page', example: 20 })
  pageSize: number;

  @ApiProperty({ description: 'Total number of items', example: 100 })
  totalCount: number;
}

export class ApiMetaDto {
  @ApiPropertyOptional({
    description: 'Pagination metadata',
    type: PageMetaDto,
    nullable: true,
  })
  page: PageMetaDto | null;

  @ApiPropertyOptional({
    description: 'Validation errors or additional metadata',
    type: [String],
    nullable: true,
    example: null,
  })
  validationObject: any[] | null;
}

export class ApiResponseDto<T> {
  @ApiProperty({ description: 'HTTP status code', example: 200 })
  statusCode: number;

  @ApiProperty({
    description: 'Response message',
    example: 'Operation completed successfully.',
  })
  message: string;

  @ApiProperty({ description: 'Response data' })
  data: T;

  @ApiProperty({ description: 'Response metadata', type: ApiMetaDto })
  meta: ApiMetaDto;
}

export class ErrorResponseDto {
  @ApiProperty({ description: 'HTTP status code', example: 400 })
  statusCode: number;

  @ApiProperty({ description: 'Error message', example: 'Validation failed' })
  message: string;

  @ApiProperty({ description: 'Empty data object', example: {} })
  data: object;

  @ApiProperty({
    description: 'Error metadata',
    type: ApiMetaDto,
    example: {
      page: null,
      validationObject: ['email must be a valid email'],
    },
  })
  meta: ApiMetaDto;
}
