import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class NavigationFeaturedDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  label?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  href?: string;
}

export class NavigationLinkDto {
  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  category_id?: number;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  label?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  href?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  thumbnailUrl?: string;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  itemCount?: number | null;
}

export class NavigationGroupDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiProperty({ type: [NavigationLinkDto], required: false })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NavigationLinkDto)
  @IsOptional()
  links?: NavigationLinkDto[];
}

export class NavigationItemDto {
  @ApiProperty({ example: 4 })
  @IsInt()
  brand_id: number;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  brand_slug?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  label: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  tagline?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  icon?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  thumbnailUrl?: string;

  @ApiProperty()
  @IsBoolean()
  show_in_nav: boolean;

  @ApiProperty({ required: false })
  @IsInt()
  @IsOptional()
  nav_order?: number;

  @ApiProperty({ type: NavigationFeaturedDto, required: false })
  @ValidateNested()
  @Type(() => NavigationFeaturedDto)
  @IsOptional()
  featured?: NavigationFeaturedDto;

  @ApiProperty({ type: [NavigationGroupDto], required: false })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NavigationGroupDto)
  @IsOptional()
  groups?: NavigationGroupDto[];
}

export class SaveNavigationDto {
  @ApiProperty({ type: [NavigationItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NavigationItemDto)
  items: NavigationItemDto[];
}
