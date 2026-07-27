import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiHeader,
} from '@nestjs/swagger';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CategoryListQueryDto } from './dto/category-list-query.dto';
import { CatalogListQueryDto } from '@Common/dto/catalog-list-query.dto';
import { ParsedQueryParam } from '@Common/decorators/parsed-query.decorator';
import { ParsedQuery } from '@Common/query/parsed-query.types';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';

@ApiTags('Categories')
@ApiHeader({
  name: 'X-Tenant-ID',
  description: 'Tenant identifier',
  required: true,
})
@Controller('categories')
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Get()
  @ApiOperation({
    summary: 'Get all categories',
    description: 'Returns flat list of all categories for the tenant',
  })
  @ApiResponse({
    status: 200,
    description: 'Categories retrieved successfully',
  })
  async findAll(
    @Query() query: CategoryListQueryDto,
    @ParsedQueryParam() parsedQuery: ParsedQuery,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.findAll(tenant.id, query, parsedQuery);
  }

  @Get('tree')
  @ApiOperation({
    summary: 'Get category tree',
    description: 'Returns hierarchical tree structure of categories',
  })
  @ApiResponse({
    status: 200,
    description: 'Category tree retrieved successfully',
  })
  async findTree(
    @Query() query: CatalogListQueryDto,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.findTree(tenant.id, query.status);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get category by ID',
    description: 'Returns a single category',
  })
  @ApiParam({ name: 'id', description: 'Category ID' })
  @ApiResponse({
    status: 200,
    description: 'Category found',
  })
  @ApiResponse({
    status: 404,
    description: 'Category not found',
  })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.findOne(id, tenant.id);
  }

  @Post()
  @TenantAdminAuth()
  @ApiOperation({
    summary: 'Create category',
    description: 'Creates a new category',
  })
  @ApiResponse({
    status: 201,
    description: 'Category created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or duplicate name/slug',
  })
  async create(
    @Body() dto: CreateCategoryDto,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.create(dto, tenant.id);
  }

  @Put(':id')
  @TenantAdminAuth()
  @ApiOperation({
    summary: 'Update category',
    description: 'Updates an existing category',
  })
  @ApiParam({ name: 'id', description: 'Category ID' })
  @ApiResponse({
    status: 200,
    description: 'Category updated successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Category not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or circular reference detected',
  })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.update(id, dto, tenant.id);
  }

  @Patch(':id')
  @TenantAdminAuth()
  @ApiOperation({
    summary: 'Update category (PATCH)',
    description: 'Partially updates an existing category',
  })
  @ApiParam({ name: 'id', description: 'Category ID' })
  @ApiResponse({
    status: 200,
    description: 'Category updated successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Category not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or circular reference detected',
  })
  async patchUpdate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.update(id, dto, tenant.id);
  }

  @Delete(':id')
  @TenantAdminAuth()
  @ApiOperation({
    summary: 'Archive category',
    description: 'Soft-deletes a category (cannot archive if it has children)',
  })
  @ApiParam({ name: 'id', description: 'Category ID' })
  @ApiResponse({
    status: 200,
    description: 'Category archived successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Category not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Cannot archive category with children',
  })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.archive(id, tenant.id);
  }

  @Post(':id/restore')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Restore archived category' })
  @ApiParam({ name: 'id', description: 'Category ID' })
  @ApiResponse({ status: 200, description: 'Category restored successfully' })
  async restore(
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.restore(id, tenant.id);
  }
}
