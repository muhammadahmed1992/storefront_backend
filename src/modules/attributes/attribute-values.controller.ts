import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader, ApiParam } from '@nestjs/swagger';
import { AttributesService } from './attributes.service';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';

/**
 * Frontend-compatible controller for /api/attribute-values
 * This matches the frontend's expected API routes
 */
@ApiTags('AttributeValues (Frontend Compatible)')
@ApiHeader({
  name: 'X-Tenant-ID',
  description: 'Tenant identifier',
  required: true,
})
@Controller('attribute-values')
export class AttributeValuesController {
  constructor(private readonly attributesService: AttributesService) {}

  @Get('by-attribute/:attributeTypeId')
  @ApiOperation({ summary: 'Get all values for an attribute type (frontend route)' })
  @ApiParam({ name: 'attributeTypeId', type: Number })
  @ApiResponse({ status: 200, description: 'List of attribute values' })
  async listByAttribute(
    @GetTenant() tenant: TenantContext,
    @Param('attributeTypeId', ParseIntPipe) attributeTypeId: number,
  ) {
    return await this.attributesService.findAttributeValuesByTypeId(tenant.id, attributeTypeId);
  }

  @Put('by-attribute/:attributeTypeId')
  @ApiOperation({ summary: 'Replace all values for an attribute type (frontend route)' })
  @ApiParam({ name: 'attributeTypeId', type: Number })
  @ApiResponse({ status: 200, description: 'Values updated successfully' })
  async saveValues(
    @GetTenant() tenant: TenantContext,
    @Param('attributeTypeId', ParseIntPipe) attributeTypeId: number,
    @Body() body: { values: Array<{ value: string; displayName?: string; displayOrder?: number }> },
  ) {
    // Delete existing values
    const existing = await this.attributesService.findAttributeValuesByTypeId(tenant.id, attributeTypeId);
    for (const val of existing) {
      await this.attributesService.deleteAttributeValue(tenant.id, val.id);
    }

    // Create new values
    const created = [];
    for (const val of body.values) {
      const dto: CreateAttributeValueDto = {
        attribute_type_id: attributeTypeId,
        value: val.value,
        display_name: val.displayName,
        display_order: val.displayOrder,
      };
      const result = await this.attributesService.createAttributeValue(tenant.id, dto);
      created.push(result);
    }

    return created;
  }

  @Post()
  @ApiOperation({ summary: 'Create a single attribute value (frontend route)' })
  @ApiResponse({ status: 201, description: 'Attribute value created' })
  async create(
    @GetTenant() tenant: TenantContext,
    @Body() dto: CreateAttributeValueDto,
  ) {
    return await this.attributesService.createAttributeValue(tenant.id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete attribute value (frontend route)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute value deleted' })
  async delete(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.attributesService.deleteAttributeValue(tenant.id, id);
  }
}
