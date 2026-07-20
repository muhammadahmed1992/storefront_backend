import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync, ValidationError } from 'class-validator';
import { ATTRIBUTE_DATA_TYPES } from './attribute-validation.util';
import { CreateAttributeTypeDto } from '../../modules/attributes/dto/create-attribute-type.dto';
import { UpdateAttributeTypeDto } from '../../modules/attributes/dto/update-attribute-type.dto';
import { CreateBrandDto } from '../../modules/brands/dto/create-brand.dto';
import { UpdateBrandDto } from '../../modules/brands/dto/update-brand.dto';

function flattenValidationErrors(errors: ValidationError[]): string[] {
  const messages: string[] = [];
  for (const err of errors) {
    if (err.constraints) {
      messages.push(...Object.values(err.constraints));
    }
    if (err.children?.length) {
      messages.push(...flattenValidationErrors(err.children));
    }
  }
  return messages;
}

function assertValidDto<T extends object>(dto: T, errors: ValidationError[]): T {
  if (errors.length) {
    throw new BadRequestException(flattenValidationErrors(errors));
  }
  return dto;
}

export function normalizeAttributeDataType(raw: unknown): string {
  const d = String(raw ?? 'text')
    .toLowerCase()
    .trim();
  if (d === 'multiselect') return 'select';
  if (d === 'date' || d === 'string') return 'text';
  return d;
}

function optionalInt(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function optionalNullableInt(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function optionalBool(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  const s = String(value).toLowerCase();
  if (s === 'true' || s === '1' || s === 'on') return true;
  if (s === 'false' || s === '0' || s === 'off') return false;
  return undefined;
}

export function mapCreateAttributeTypeBody(
  body: Record<string, unknown>,
): CreateAttributeTypeDto {
  const name = String(body.name ?? '').trim();
  const displayName = String(
    body.display_name ?? body.displayName ?? name,
  ).trim();
  const dataType = normalizeAttributeDataType(body.data_type ?? body.dataType);

  const mapped: CreateAttributeTypeDto = {
    name,
    slug: body.slug ? String(body.slug).trim() : undefined,
    display_name: displayName,
    data_type: dataType,
    category_id: optionalInt(body.category_id ?? body.categoryId),
    is_required: optionalBool(body.is_required ?? body.isRequired),
    creates_variants: optionalBool(
      body.creates_variants ?? body.createsVariants,
    ),
    is_searchable: optionalBool(body.is_searchable ?? body.isSearchable),
    is_filterable: optionalBool(body.is_filterable ?? body.isFilterable),
    min_length: optionalInt(body.min_length ?? body.minLength),
    max_length: optionalInt(body.max_length ?? body.maxLength),
    min_value:
      body.min_value !== undefined || body.minValue !== undefined
        ? Number(body.min_value ?? body.minValue)
        : undefined,
    max_value:
      body.max_value !== undefined || body.maxValue !== undefined
        ? Number(body.max_value ?? body.maxValue)
        : undefined,
  };

  if (!ATTRIBUTE_DATA_TYPES.includes(mapped.data_type as (typeof ATTRIBUTE_DATA_TYPES)[number])) {
    throw new BadRequestException(
      `data_type must be one of the following values: ${ATTRIBUTE_DATA_TYPES.join(', ')}`,
    );
  }

  const dto = plainToInstance(CreateAttributeTypeDto, mapped);
  return assertValidDto(dto, validateSync(dto));
}

export function mapUpdateAttributeTypeBody(
  body: Record<string, unknown>,
): UpdateAttributeTypeDto {
  const mapped: Record<string, unknown> = {};

  if (body.name !== undefined) mapped.name = String(body.name).trim();
  if (body.slug !== undefined) mapped.slug = String(body.slug).trim();
  if (body.display_name !== undefined || body.displayName !== undefined) {
    mapped.display_name = String(body.display_name ?? body.displayName).trim();
  }
  if (body.data_type !== undefined || body.dataType !== undefined) {
    mapped.data_type = normalizeAttributeDataType(
      body.data_type ?? body.dataType,
    );
  }
  if (body.category_id !== undefined || body.categoryId !== undefined) {
    const raw = body.category_id ?? body.categoryId;
    mapped.category_id = optionalNullableInt(raw);
  }
  if (body.is_required !== undefined || body.isRequired !== undefined) {
    mapped.is_required = optionalBool(body.is_required ?? body.isRequired);
  }
  if (body.creates_variants !== undefined || body.createsVariants !== undefined) {
    mapped.creates_variants = optionalBool(
      body.creates_variants ?? body.createsVariants,
    );
  }
  if (body.is_searchable !== undefined || body.isSearchable !== undefined) {
    mapped.is_searchable = optionalBool(
      body.is_searchable ?? body.isSearchable,
    );
  }
  if (body.is_filterable !== undefined || body.isFilterable !== undefined) {
    mapped.is_filterable = optionalBool(
      body.is_filterable ?? body.isFilterable,
    );
  }
  if (body.min_length !== undefined || body.minLength !== undefined) {
    mapped.min_length = optionalNullableInt(body.min_length ?? body.minLength);
  }
  if (body.max_length !== undefined || body.maxLength !== undefined) {
    mapped.max_length = optionalNullableInt(body.max_length ?? body.maxLength);
  }
  if (body.min_value !== undefined || body.minValue !== undefined) {
    mapped.min_value = Number(body.min_value ?? body.minValue);
  }
  if (body.max_value !== undefined || body.maxValue !== undefined) {
    mapped.max_value = Number(body.max_value ?? body.maxValue);
  }

  const dto = plainToInstance(UpdateAttributeTypeDto, mapped);
  return assertValidDto(dto, validateSync(dto, { skipMissingProperties: true }));
}

export function mapBrandFormFields(
  body: Record<string, unknown>,
): CreateBrandDto {
  const mapped: CreateBrandDto = {
    name: String(body.name ?? '').trim(),
    slug: body.slug ? String(body.slug).trim() : undefined,
    description: body.description
      ? String(body.description).trim()
      : undefined,
    logoUrl:
      body.logoUrl !== undefined
        ? String(body.logoUrl).trim()
        : body.logo_url !== undefined
          ? String(body.logo_url).trim()
          : undefined,
  };

  const dto = plainToInstance(CreateBrandDto, mapped);
  return assertValidDto(dto, validateSync(dto));
}

export function mapBrandUpdateFormFields(
  body: Record<string, unknown>,
): UpdateBrandDto {
  const mapped: Record<string, unknown> = {};
  if (body.name !== undefined) mapped.name = String(body.name).trim();
  if (body.slug !== undefined) mapped.slug = String(body.slug).trim();
  if (body.description !== undefined) {
    mapped.description = String(body.description).trim();
  }
  if (body.logoUrl !== undefined || body.logo_url !== undefined) {
    mapped.logoUrl = String(body.logoUrl ?? body.logo_url).trim();
  }

  const dto = plainToInstance(UpdateBrandDto, mapped);
  return assertValidDto(dto, validateSync(dto, { skipMissingProperties: true }));
}
