import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiHeader, ApiParam } from '@nestjs/swagger';
import { AttributesService } from './attributes.service';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import {
  mapCreateAttributeTypeBody,
  mapUpdateAttributeTypeBody,
} from '@Common/utils/frontend-api.util';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';

/**
 * Unified Attributes Controller
 * Handles both standard REST routes and frontend-compatible routes
 */
@ApiTags('Attributes')
@ApiHeader({
  name: 'X-Tenant-ID',
  description: 'Tenant identifier',
  required: true,
})
@Controller()
export class AttributesController {
  constructor(private readonly attributesService: AttributesService) {}

  // ==================== ATTRIBUTE TYPES (Standard Routes) ====================

  @Post('attributes/types')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Create a new attribute type' })
  @ApiResponse({ status: 201, description: 'Attribute type created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - duplicate name' })
  async createAttributeType(
    @GetTenant() tenant: TenantContext,
    @Body() body: Record<string, unknown>,
  ) {
    const dto = mapCreateAttributeTypeBody(body);
    return await this.attributesService.createAttributeType(tenant.id, dto);
  }

  @Get('attributes/types')
  @ApiOperation({ summary: 'Get all attribute types' })
  @ApiQuery({ name: 'categoryId', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'List of attribute types' })
  async findAllAttributeTypes(
    @GetTenant() tenant: TenantContext,
    @Query('categoryId', new ParseIntPipe({ optional: true })) categoryId?: number,
  ) {
    return await this.attributesService.findAllAttributeTypes(tenant.id, categoryId);
  }

  @Get('attributes/types/:id')
  @ApiOperation({ summary: 'Get attribute type by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type found' })
  @ApiResponse({ status: 404, description: 'Attribute type not found' })
  async findAttributeTypeById(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.attributesService.findAttributeTypeById(tenant.id, id);
  }

  @Put('attributes/types/:id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update attribute type' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type updated successfully' })
  @ApiResponse({ status: 404, description: 'Attribute type not found' })
  async updateAttributeType(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    const dto = mapUpdateAttributeTypeBody(body);
    return await this.attributesService.updateAttributeType(tenant.id, id, dto);
  }

  @Patch('attributes/types/:id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update attribute type (PATCH)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type updated successfully' })
  @ApiResponse({ status: 404, description: 'Attribute type not found' })
  async patchUpdateAttributeType(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    const dto = mapUpdateAttributeTypeBody(body);
    return await this.attributesService.updateAttributeType(tenant.id, id, dto);
  }

  @Delete('attributes/types/:id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Delete attribute type' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type deleted successfully' })
  @ApiResponse({ status: 404, description: 'Attribute type not found' })
  async deleteAttributeType(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.attributesService.deleteAttributeType(tenant.id, id);
  }

  // ==================== ATTRIBUTE VALUES (Standard Routes) ====================

  @Post('attributes/values')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Create a new attribute value' })
  @ApiResponse({ status: 201, description: 'Attribute value created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - duplicate value' })
  async createAttributeValue(
    @GetTenant() tenant: TenantContext,
    @Body() dto: CreateAttributeValueDto,
  ) {
    return await this.attributesService.createAttributeValue(tenant.id, dto);
  }

  @Get('attributes/values')
  @ApiOperation({ summary: 'Get all attribute values' })
  @ApiQuery({ name: 'attributeTypeId', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'List of attribute values' })
  async findAllAttributeValues(
    @GetTenant() tenant: TenantContext,
    @Query('attributeTypeId', new ParseIntPipe({ optional: true })) attributeTypeId?: number,
  ) {
    return await this.attributesService.findAllAttributeValues(tenant.id, attributeTypeId);
  }

  @Get('attributes/values/:id')
  @ApiOperation({ summary: 'Get attribute value by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute value found' })
  @ApiResponse({ status: 404, description: 'Attribute value not found' })
  async findAttributeValueById(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.attributesService.findAttributeValueById(tenant.id, id);
  }

  @Put('attributes/values/:id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update attribute value' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute value updated successfully' })
  @ApiResponse({ status: 404, description: 'Attribute value not found' })
  async updateAttributeValue(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAttributeValueDto,
  ) {
    return await this.attributesService.updateAttributeValue(tenant.id, id, dto);
  }

  @Delete('attributes/values/:id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Delete attribute value' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute value deleted successfully' })
  @ApiResponse({ status: 404, description: 'Attribute value not found' })
  async deleteAttributeValue(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.attributesService.deleteAttributeValue(tenant.id, id);
  }

  @Get('attributes/types/:id/values')
  @ApiOperation({ summary: 'Get all values for a specific attribute type' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'List of attribute values for the type' })
  @ApiResponse({ status: 404, description: 'Attribute type not found' })
  async findAttributeValuesByTypeId(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.attributesService.findAttributeValuesByTypeId(tenant.id, id);
  }

  // ==================== FRONTEND-COMPATIBLE ROUTES ====================

  @Get('attributeTypes')
  @ApiOperation({ summary: 'Get all attribute types (frontend route)' })
  @ApiQuery({ name: 'categoryId', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'List of attribute types' })
  async listAttributeTypes(
    @GetTenant() tenant: TenantContext,
    @Query('categoryId', new ParseIntPipe({ optional: true })) categoryId?: number,
  ) {
    return await this.attributesService.findAllAttributeTypes(tenant.id, categoryId);
  }

  @Get('attributeTypes/:id')
  @ApiOperation({ summary: 'Get attribute type by ID (frontend route)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type found' })
  async getAttributeType(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.attributesService.findAttributeTypeById(tenant.id, id);
  }

  @Post('attributeTypes')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Create attribute type (frontend route)' })
  @ApiResponse({ status: 201, description: 'Attribute type created' })
  async createAttributeTypeFrontend(
    @GetTenant() tenant: TenantContext,
    @Body() body: Record<string, unknown>,
  ) {
    const dto = mapCreateAttributeTypeBody(body);
    return await this.attributesService.createAttributeType(tenant.id, dto);
  }

  @Put('attributeTypes/:id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update attribute type (frontend route)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type updated' })
  async updateAttributeTypeFrontend(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    const dto = mapUpdateAttributeTypeBody(body);
    return await this.attributesService.updateAttributeType(tenant.id, id, dto);
  }

  @Patch('attributeTypes/:id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update attribute type (frontend route, PATCH)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type updated' })
  async patchUpdateAttributeTypeFrontend(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    const dto = mapUpdateAttributeTypeBody(body);
    return await this.attributesService.updateAttributeType(tenant.id, id, dto);
  }

  @Delete('attributeTypes/:id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Delete attribute type (frontend route)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type deleted' })
  async deleteAttributeTypeFrontend(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.attributesService.deleteAttributeType(tenant.id, id);
  }

  @Get('attribute-values/by-attribute/:attributeTypeId')
  @ApiOperation({ summary: 'Get all values for an attribute type (frontend route)' })
  @ApiParam({ name: 'attributeTypeId', type: Number })
  @ApiResponse({ status: 200, description: 'List of attribute values' })
  async listValuesByAttribute(
    @GetTenant() tenant: TenantContext,
    @Param('attributeTypeId', ParseIntPipe) attributeTypeId: number,
  ) {
    return await this.attributesService.findAttributeValuesByTypeId(tenant.id, attributeTypeId);
  }

  @Put('attribute-values/by-attribute/:attributeTypeId')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Replace all values for an attribute type (frontend route)' })
  @ApiParam({ name: 'attributeTypeId', type: Number })
  @ApiResponse({ status: 200, description: 'Values updated successfully' })
  async saveValuesByAttribute(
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

  @Patch('attribute-values/by-attribute/:attributeTypeId')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Replace all values for an attribute type (frontend route, PATCH)' })
  @ApiParam({ name: 'attributeTypeId', type: Number })
  @ApiResponse({ status: 200, description: 'Values updated successfully' })
  async patchSaveValuesByAttribute(
    @GetTenant() tenant: TenantContext,
    @Param('attributeTypeId', ParseIntPipe) attributeTypeId: number,
    @Body() body: { values: Array<{ value: string; displayName?: string; displayOrder?: number }> },
  ) {
    return this.saveValuesByAttribute(tenant, attributeTypeId, body);
  }

  @Post('attribute-values')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Create a single attribute value (frontend route)' })
  @ApiResponse({ status: 201, description: 'Attribute value created' })
  async createAttributeValueFrontend(
    @GetTenant() tenant: TenantContext,
    @Body() dto: CreateAttributeValueDto,
  ) {
    return await this.attributesService.createAttributeValue(tenant.id, dto);
  }

  @Delete('attribute-values/:id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Delete attribute value (frontend route)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute value deleted' })
  async deleteAttributeValueFrontend(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.attributesService.deleteAttributeValue(tenant.id, id);
  }
}
