import { BadRequestException } from '@nestjs/common';

export const ATTRIBUTE_DATA_TYPES = [
  'text',
  'number',
  'boolean',
  'select',
  'textarea',
] as const;

export type AttributeDataType = (typeof ATTRIBUTE_DATA_TYPES)[number];

export interface AttributeTypeRules {
  data_type: string;
  is_required?: boolean | null;
  min_length?: number | null;
  max_length?: number | null;
  min_value?: string | number | null;
  max_value?: string | number | null;
}

export function slugifyAttributeName(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || 'attribute';
}

export function validateAttributeTypeRules(dto: AttributeTypeRules): void {
  if (!ATTRIBUTE_DATA_TYPES.includes(dto.data_type as AttributeDataType)) {
    throw new BadRequestException(
      `data_type must be one of: ${ATTRIBUTE_DATA_TYPES.join(', ')}`,
    );
  }

  const textLike = dto.data_type === 'text' || dto.data_type === 'textarea';
  const numeric = dto.data_type === 'number';

  if (textLike) {
    if (dto.min_value != null || dto.max_value != null) {
      throw new BadRequestException('min_value and max_value apply only when data_type is number');
    }
  }

  if (numeric) {
    if (dto.min_length != null || dto.max_length != null) {
      throw new BadRequestException('min_length and max_length apply only when data_type is text or textarea');
    }
    if (dto.min_value != null && dto.max_value != null) {
      const min = Number(dto.min_value);
      const max = Number(dto.max_value);
      if (!Number.isNaN(min) && !Number.isNaN(max) && min > max) {
        throw new BadRequestException('min_value cannot be greater than max_value');
      }
    }
  }

  if (dto.data_type === 'boolean' || dto.data_type === 'select') {
    if (dto.min_length != null || dto.max_length != null) {
      throw new BadRequestException('min_length and max_length apply only when data_type is text or textarea');
    }
    if (dto.min_value != null || dto.max_value != null) {
      throw new BadRequestException('min_value and max_value apply only when data_type is number');
    }
  }

  if (dto.min_length != null && dto.max_length != null && dto.min_length > dto.max_length) {
    throw new BadRequestException('min_length cannot be greater than max_length');
  }
}
