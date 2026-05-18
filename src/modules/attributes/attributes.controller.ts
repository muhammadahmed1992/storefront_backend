import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiHeader, ApiParam } from '@nestjs/swagger';
import { AttributesService } from './attributes.service';
import { CreateAttributeTypeDto } from './dto/create-attribute-type.dto';
import { UpdateAttributeTypeDto } from './dto/update-attribute-type.dto';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';

@ApiTags('Attributes')
@ApiHeader({
  name: 'X-Tenant-ID',
  description: 'Tenant identifier',
  required: true,
})
@Controller('attributes')
export class AttributesController {
  constructor(private readonly attributesService: AttributesService) {}

  // ==================== ATTRIBUTE TYPES ====================

  @Post('types')
  @ApiOperation({ summary: 'Create a new attribute type' })
  @ApiResponse({ status: 201, description: 'Attribute type created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - duplicate name' })
  async createAttributeType(
    @GetTenant() tenant: TenantContext,
    @Body() dto: CreateAttributeTypeDto,
  ) {
    return await this.attributesService.createAttributeType(tenant.id, dto);
  }

  @Get('types')
  @ApiOperation({ summary: 'Get all attribute types' })
  @ApiQuery({ name: 'categoryId', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'List of attribute types' })
  async findAllAttributeTypes(
    @GetTenant() tenant: TenantContext,
    @Query('categoryId', new ParseIntPipe({ optional: true })) categoryId?: number,
  ) {
    return await this.attributesService.findAllAttributeTypes(tenant.id, categoryId);
  }

  @Get('types/:id')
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

  @Put('types/:id')
  @ApiOperation({ summary: 'Update attribute type' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type updated successfully' })
  @ApiResponse({ status: 404, description: 'Attribute type not found' })
  async updateAttributeType(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAttributeTypeDto,
  ) {
    return await this.attributesService.updateAttributeType(tenant.id, id, dto);
  }

  @Delete('types/:id')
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

  // ==================== ATTRIBUTE VALUES ====================

  @Post('values')
  @ApiOperation({ summary: 'Create a new attribute value' })
  @ApiResponse({ status: 201, description: 'Attribute value created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - duplicate value' })
  async createAttributeValue(
    @GetTenant() tenant: TenantContext,
    @Body() dto: CreateAttributeValueDto,
  ) {
    return await this.attributesService.createAttributeValue(tenant.id, dto);
  }

  @Get('values')
  @ApiOperation({ summary: 'Get all attribute values' })
  @ApiQuery({ name: 'attributeTypeId', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'List of attribute values' })
  async findAllAttributeValues(
    @GetTenant() tenant: TenantContext,
    @Query('attributeTypeId', new ParseIntPipe({ optional: true })) attributeTypeId?: number,
  ) {
    return await this.attributesService.findAllAttributeValues(tenant.id, attributeTypeId);
  }

  @Get('values/:id')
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

  @Put('values/:id')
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

  @Delete('values/:id')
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

  @Get('types/:id/values')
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
}
