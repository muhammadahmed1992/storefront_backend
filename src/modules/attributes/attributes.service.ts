import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { AttributesRepository } from './attributes.repository';
import { CreateAttributeTypeDto } from './dto/create-attribute-type.dto';
import { UpdateAttributeTypeDto } from './dto/update-attribute-type.dto';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';

@Injectable()
export class AttributesService {
  private readonly logger = new Logger(AttributesService.name);

  constructor(private readonly repository: AttributesRepository) {}

  // ==================== ATTRIBUTE TYPES ====================

  async createAttributeType(tenantId: number, dto: CreateAttributeTypeDto) {
    this.logger.log(`Creating attribute type: ${dto.name} for tenant ${tenantId}`);
    
    try {
      const attributeType = await this.repository.createAttributeType(tenantId, dto);
      this.logger.log(`Attribute type created with ID: ${attributeType.id}`);
      return attributeType;
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('Attribute type with this name already exists');
      }
      this.logger.error(`Failed to create attribute type: ${error.message}`);
      throw error;
    }
  }

  async findAllAttributeTypes(tenantId: number, categoryId?: number) {
    this.logger.log(`Fetching attribute types for tenant ${tenantId}, category: ${categoryId ?? 'all'}`);
    return await this.repository.findAllAttributeTypes(tenantId, categoryId);
  }

  async findAttributeTypeById(tenantId: number, id: number) {
    const attributeType = await this.repository.findAttributeTypeById(tenantId, id);
    
    if (!attributeType) {
      throw new NotFoundException(`Attribute type with ID ${id} not found`);
    }
    
    return attributeType;
  }

  async updateAttributeType(tenantId: number, id: number, dto: UpdateAttributeTypeDto) {
    this.logger.log(`Updating attribute type ${id} for tenant ${tenantId}`);
    
    await this.findAttributeTypeById(tenantId, id);
    
    try {
      const updated = await this.repository.updateAttributeType(tenantId, id, dto);
      
      if (!updated) {
        throw new NotFoundException(`Attribute type with ID ${id} not found`);
      }
      
      this.logger.log(`Attribute type ${id} updated successfully`);
      return updated;
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('Attribute type with this name already exists');
      }
      throw error;
    }
  }

  async deleteAttributeType(tenantId: number, id: number) {
    this.logger.log(`Deleting attribute type ${id} for tenant ${tenantId}`);
    
    await this.findAttributeTypeById(tenantId, id);
    
    const deleted = await this.repository.deleteAttributeType(tenantId, id);
    
    if (!deleted) {
      throw new NotFoundException(`Attribute type with ID ${id} not found`);
    }
    
    this.logger.log(`Attribute type ${id} deleted successfully`);
    return deleted;
  }

  // ==================== ATTRIBUTE VALUES ====================

  async createAttributeValue(tenantId: number, dto: CreateAttributeValueDto) {
    this.logger.log(`Creating attribute value for type ${dto.attribute_type_id}, tenant ${tenantId}`);
    
    await this.findAttributeTypeById(tenantId, dto.attribute_type_id);
    
    try {
      const attributeValue = await this.repository.createAttributeValue(tenantId, dto);
      this.logger.log(`Attribute value created with ID: ${attributeValue.id}`);
      return attributeValue;
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('Attribute value already exists for this type');
      }
      this.logger.error(`Failed to create attribute value: ${error.message}`);
      throw error;
    }
  }

  async findAllAttributeValues(tenantId: number, attributeTypeId?: number) {
    this.logger.log(`Fetching attribute values for tenant ${tenantId}, type: ${attributeTypeId ?? 'all'}`);
    
    if (attributeTypeId) {
      await this.findAttributeTypeById(tenantId, attributeTypeId);
    }
    
    return await this.repository.findAllAttributeValues(tenantId, attributeTypeId);
  }

  async findAttributeValueById(tenantId: number, id: number) {
    const attributeValue = await this.repository.findAttributeValueById(tenantId, id);
    
    if (!attributeValue) {
      throw new NotFoundException(`Attribute value with ID ${id} not found`);
    }
    
    return attributeValue;
  }

  async updateAttributeValue(tenantId: number, id: number, dto: UpdateAttributeValueDto) {
    this.logger.log(`Updating attribute value ${id} for tenant ${tenantId}`);
    
    await this.findAttributeValueById(tenantId, id);
    
    try {
      const updated = await this.repository.updateAttributeValue(tenantId, id, dto);
      
      if (!updated) {
        throw new NotFoundException(`Attribute value with ID ${id} not found`);
      }
      
      this.logger.log(`Attribute value ${id} updated successfully`);
      return updated;
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('Attribute value already exists for this type');
      }
      throw error;
    }
  }

  async deleteAttributeValue(tenantId: number, id: number) {
    this.logger.log(`Deleting attribute value ${id} for tenant ${tenantId}`);
    
    await this.findAttributeValueById(tenantId, id);
    
    const deleted = await this.repository.deleteAttributeValue(tenantId, id);
    
    if (!deleted) {
      throw new NotFoundException(`Attribute value with ID ${id} not found`);
    }
    
    this.logger.log(`Attribute value ${id} deleted successfully`);
    return deleted;
  }

  async findAttributeValuesByTypeId(tenantId: number, attributeTypeId: number) {
    await this.findAttributeTypeById(tenantId, attributeTypeId);
    return await this.repository.findAttributeValuesByTypeId(tenantId, attributeTypeId);
  }
}
