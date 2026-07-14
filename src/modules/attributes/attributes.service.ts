import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { AttributesRepository } from './attributes.repository';
import { CreateAttributeTypeDto } from './dto/create-attribute-type.dto';
import { UpdateAttributeTypeDto } from './dto/update-attribute-type.dto';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';
import {
  validateAttributeTypeRules,
  slugifyAttributeName,
} from '@Common/utils/attribute-validation.util';
import { TenantOwnershipService } from '@Common/services/tenant-ownership.service';

@Injectable()
export class AttributesService {
  private readonly logger = new Logger(AttributesService.name);

  constructor(
    private readonly repository: AttributesRepository,
    private readonly ownership: TenantOwnershipService,
  ) {}

  async createAttributeType(_tenantId: number, dto: CreateAttributeTypeDto) {
    validateAttributeTypeRules(dto);

    if (dto.category_id) {
      await this.ownership.assertCategoryId(dto.category_id);
    }

    if (dto.data_type === 'select' && dto.creates_variants) {
      // select types use attribute_values; variant flag is allowed
    }

    const slug = dto.slug?.trim() || slugifyAttributeName(dto.name);
    this.logger.log(`Creating attribute type: ${dto.name} (slug: ${slug})`);

    try {
      return await this.repository.createAttributeType({ ...dto, slug });
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException(
          'Attribute type with this name or slug already exists for this tenant',
        );
      }
      throw error;
    }
  }

  async findAllAttributeTypes(_tenantId: number, categoryId?: number) {
    return await this.repository.findAllAttributeTypes(categoryId);
  }

  async findAttributeTypeById(_tenantId: number, id: number) {
    const attributeType = await this.repository.findAttributeTypeById(id);

    if (!attributeType) {
      throw new NotFoundException(`Attribute type with ID ${id} not found`);
    }

    return attributeType;
  }

  async updateAttributeType(_tenantId: number, id: number, dto: UpdateAttributeTypeDto) {
    const existing = await this.findAttributeTypeById(_tenantId, id);
    validateAttributeTypeRules({ ...existing, ...dto });

    if (dto.category_id) {
      await this.ownership.assertCategoryId(dto.category_id);
    }

    if (dto.data_type === 'select') {
      // Values managed via attribute_values endpoints
    }

    try {
      const updated = await this.repository.updateAttributeType(id, dto);

      if (!updated) {
        throw new NotFoundException(`Attribute type with ID ${id} not found`);
      }

      return updated;
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException(
          'Attribute type with this name or slug already exists for this tenant',
        );
      }
      throw error;
    }
  }

  async deleteAttributeType(_tenantId: number, id: number) {
    await this.findAttributeTypeById(_tenantId, id);

    const deleted = await this.repository.deleteAttributeType(id);

    if (!deleted) {
      throw new NotFoundException(`Attribute type with ID ${id} not found`);
    }

    return deleted;
  }

  async createAttributeValue(_tenantId: number, dto: CreateAttributeValueDto) {
    const type = await this.findAttributeTypeById(_tenantId, dto.attribute_type_id);

    if (type.data_type !== 'select') {
      throw new BadRequestException(
        'Predefined values can only be added when attribute data_type is select',
      );
    }

    try {
      return await this.repository.createAttributeValue(dto);
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('Attribute value already exists for this type');
      }
      throw error;
    }
  }

  async findAllAttributeValues(_tenantId: number, attributeTypeId?: number) {
    if (attributeTypeId) {
      await this.findAttributeTypeById(_tenantId, attributeTypeId);
    }

    return await this.repository.findAllAttributeValues(attributeTypeId);
  }

  async findAttributeValueById(_tenantId: number, id: number) {
    const attributeValue = await this.repository.findAttributeValueById(id);

    if (!attributeValue) {
      throw new NotFoundException(`Attribute value with ID ${id} not found`);
    }

    return attributeValue;
  }

  async updateAttributeValue(_tenantId: number, id: number, dto: UpdateAttributeValueDto) {
    await this.findAttributeValueById(_tenantId, id);

    try {
      const updated = await this.repository.updateAttributeValue(id, dto);

      if (!updated) {
        throw new NotFoundException(`Attribute value with ID ${id} not found`);
      }

      return updated;
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('Attribute value already exists for this type');
      }
      throw error;
    }
  }

  async deleteAttributeValue(_tenantId: number, id: number) {
    await this.findAttributeValueById(_tenantId, id);

    const deleted = await this.repository.deleteAttributeValue(id);

    if (!deleted) {
      throw new NotFoundException(`Attribute value with ID ${id} not found`);
    }

    return deleted;
  }

  async findAttributeValuesByTypeId(_tenantId: number, attributeTypeId: number) {
    await this.findAttributeTypeById(_tenantId, attributeTypeId);
    return await this.repository.findAttributeValuesByTypeId(attributeTypeId);
  }
}
