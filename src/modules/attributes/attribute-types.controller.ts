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
import { CreateAttributeTypeDto } from './dto/create-attribute-type.dto';
import { UpdateAttributeTypeDto } from './dto/update-attribute-type.dto';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';

/**
 * Frontend-compatible controller for /api/attributeTypes
 * This matches the frontend's expected API routes
 */
@ApiTags('AttributeTypes (Frontend Compatible)')
@ApiHeader({
  name: 'X-Tenant-ID',
  description: 'Tenant identifier',
  required: true,
})
@Controller('attributeTypes')
export class AttributeTypesController {
  constructor(private readonly attributesService: AttributesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all attribute types (frontend route)' })
  @ApiResponse({ status: 200, description: 'List of attribute types' })
  async list(@GetTenant() tenant: TenantContext) {
    return await this.attributesService.findAllAttributeTypes(tenant.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get attribute type by ID (frontend route)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type found' })
  @ApiResponse({ status: 404, description: 'Attribute type not found' })
  async get(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.attributesService.findAttributeTypeById(tenant.id, id);
  }

  @Post()
  @ApiOperation({ summary: 'Create attribute type (frontend route)' })
  @ApiResponse({ status: 201, description: 'Attribute type created' })
  async create(
    @GetTenant() tenant: TenantContext,
    @Body() dto: CreateAttributeTypeDto,
  ) {
    return await this.attributesService.createAttributeType(tenant.id, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update attribute type (frontend route)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type updated' })
  async update(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAttributeTypeDto,
  ) {
    return await this.attributesService.updateAttributeType(tenant.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete attribute type (frontend route)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Attribute type deleted' })
  async delete(
    @GetTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.attributesService.deleteAttributeType(tenant.id, id);
  }
}
