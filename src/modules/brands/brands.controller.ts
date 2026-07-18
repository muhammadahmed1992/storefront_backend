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
  UseInterceptors,
  Req,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiHeader,
  ApiConsumes,
} from '@nestjs/swagger';
import { Request } from 'express';
import { BrandsService } from './brands.service';
import { UploadsService } from '../uploads/uploads.service';
import {
  mapBrandFormFields,
  mapBrandUpdateFormFields,
} from '@Common/utils/frontend-api.util';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';
import { BrandListQueryDto } from './dto/brand-list-query.dto';
import { ParsedQueryParam } from '@Common/decorators/parsed-query.decorator';
import { ParsedQuery } from '@Common/query/parsed-query.types';

@ApiTags('Brands')
@ApiHeader({
  name: 'X-Tenant-ID',
  description: 'Tenant identifier',
  required: true,
})
@Controller('brands')
export class BrandsController {
  constructor(
    private readonly service: BrandsService,
    private readonly uploadsService: UploadsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get all brands' })
  @ApiResponse({ status: 200, description: 'Brands retrieved successfully' })
  async findAll(
    @Query() query: BrandListQueryDto,
    @ParsedQueryParam() parsedQuery: ParsedQuery,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.findAll(tenant.id, query, parsedQuery);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get brand by ID' })
  @ApiParam({ name: 'id', description: 'Brand ID' })
  @ApiResponse({ status: 200, description: 'Brand found' })
  @ApiResponse({ status: 404, description: 'Brand not found' })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.findOne(id, tenant.id);
  }

  @Post()
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Create brand' })
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseInterceptors(
    AnyFilesInterceptor({
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiResponse({ status: 201, description: 'Brand created successfully' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async create(
    @Req() req: Request,
    @Body() body: Record<string, unknown>,
    @GetTenant() tenant: TenantContext,
  ) {
    const dto = await this.resolveBrandCreateDto(req, body);
    return this.service.create(dto, tenant.id);
  }

  @Put(':id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update brand' })
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseInterceptors(
    AnyFilesInterceptor({
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiParam({ name: 'id', description: 'Brand ID' })
  @ApiResponse({ status: 200, description: 'Brand updated successfully' })
  @ApiResponse({ status: 404, description: 'Brand not found' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Body() body: Record<string, unknown>,
    @GetTenant() tenant: TenantContext,
  ) {
    const dto = await this.resolveBrandUpdateDto(req, body);
    return this.service.update(id, dto, tenant.id);
  }

  @Patch(':id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Update brand (PATCH)' })
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseInterceptors(
    AnyFilesInterceptor({
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiParam({ name: 'id', description: 'Brand ID' })
  @ApiResponse({ status: 200, description: 'Brand updated successfully' })
  @ApiResponse({ status: 404, description: 'Brand not found' })
  async patchUpdate(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Body() body: Record<string, unknown>,
    @GetTenant() tenant: TenantContext,
  ) {
    const dto = await this.resolveBrandUpdateDto(req, body);
    return this.service.update(id, dto, tenant.id);
  }

  @Delete(':id')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Archive brand' })
  @ApiParam({ name: 'id', description: 'Brand ID' })
  @ApiResponse({ status: 200, description: 'Brand archived successfully' })
  @ApiResponse({ status: 404, description: 'Brand not found' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.archive(id, tenant.id);
  }

  @Post(':id/restore')
  @TenantAdminAuth()
  @ApiOperation({ summary: 'Restore archived brand' })
  @ApiParam({ name: 'id', description: 'Brand ID' })
  @ApiResponse({ status: 200, description: 'Brand restored successfully' })
  async restore(
    @Param('id', ParseIntPipe) id: number,
    @GetTenant() tenant: TenantContext,
  ) {
    return this.service.restore(id, tenant.id);
  }

  private async resolveBrandCreateDto(
    req: Request,
    body: Record<string, unknown>,
  ) {
    const dto = mapBrandFormFields(body);
    const logoFile = this.findUploadedFile(req, 'logoFile');
    if (logoFile) {
      const uploaded = await this.uploadsService.saveImage(logoFile, 'brands');
      dto.logoUrl = uploaded.relativePath;
    }
    return dto;
  }

  private async resolveBrandUpdateDto(
    req: Request,
    body: Record<string, unknown>,
  ) {
    const dto = mapBrandUpdateFormFields(body);
    const logoFile = this.findUploadedFile(req, 'logoFile');
    if (logoFile) {
      const uploaded = await this.uploadsService.saveImage(logoFile, 'brands');
      dto.logoUrl = uploaded.relativePath;
    }
    return dto;
  }

  private findUploadedFile(
    req: Request,
    fieldName: string,
  ): Express.Multer.File | undefined {
    const files = req.files;
    if (Array.isArray(files)) {
      return files.find((f) => f.fieldname === fieldName);
    }
    if (files && typeof files === 'object') {
      const list = (files as Record<string, Express.Multer.File[]>)[fieldName];
      return list?.[0];
    }
    const single = req.file;
    if (single?.fieldname === fieldName) return single;
    return undefined;
  }
}
