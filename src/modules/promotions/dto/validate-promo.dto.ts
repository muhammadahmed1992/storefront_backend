import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsString, Min, MinLength } from 'class-validator';

export class ValidatePromoDto {
  @ApiProperty({ example: 'SAVE10' })
  @IsString()
  @MinLength(1)
  code!: string;

  @ApiProperty({ example: 2500 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  subtotal!: number;
}

export class ValidatePromoResponseDto {
  @ApiProperty()
  code!: string;

  @ApiProperty()
  discountType!: string;

  @ApiProperty()
  discountValue!: number;

  @ApiProperty()
  discountAmount!: number;

  @ApiProperty()
  subtotal!: number;

  @ApiProperty()
  totalAfterDiscount!: number;
}
