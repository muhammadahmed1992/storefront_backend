import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { BrandsRepository } from './brands.repository';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';
import { BrandListQueryDto } from './dto/brand-list-query.dto';
import { ParsedQuery } from '@Common/query/parsed-query.types';
import { buildPaginatedResponse } from '@Common/query/query-response.util';
import { resolveBrandListQuery } from './query/brand-list-query.resolver';
import { runDbOperation } from '@Common/utils/database-error.util';
import { assertNotArchived, assertRestorable } from '@Common/utils/lifecycle-guards.util';
import { logLifecycleAction, logTransactionFailure } from '@Common/utils/lifecycle-log.util';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { invalidateBrandHtmlCache } from '@Common/utils/invalidate-brand-html-cache.util';
import { invalidateHomepageHtmlCache } from '@Common/utils/invalidate-homepage-cache.util';

@Injectable()
export class BrandsService {
  private readonly logger = new Logger(BrandsService.name);

  constructor(
    private readonly repository: BrandsRepository,
    @Optional()
    private readonly htmlCacheInvalidation?: HtmlCacheInvalidationService,
  ) {}

  private get tenantId(): number | undefined {
    return tenantLocalStorage.getStore()?.id;
  }

  async findAll(_tenantId: number, query: BrandListQueryDto, pipeParsed?: ParsedQuery) {
    const context = resolveBrandListQuery(query, pipeParsed);
    const { rows, pagination } = await this.repository.search(context);
    return buildPaginatedResponse(rows, pagination);
  }

  async findOne(id: number, _tenantId: number) {
    const brand = await this.repository.findById(id);
    if (!brand) {
      throw new NotFoundException(`Brand with ID ${id} not found`);
    }
    return brand;
  }

  async findBySlug(slug: string, _tenantId: number) {
    const brand = await this.repository.findBySlug(slug);
    if (!brand) {
      throw new NotFoundException(`Brand with slug "${slug}" not found`);
    }
    return brand;
  }

  async create(dto: CreateBrandDto, _tenantId: number) {
    try {
      const created = await runDbOperation(
        () => this.repository.create(dto),
        { entity: 'brand' },
      );
      logLifecycleAction(this.logger, 'brand', 'create', created.id, this.tenantId);
      invalidateHomepageHtmlCache(this.htmlCacheInvalidation, _tenantId);
      invalidateBrandHtmlCache(this.htmlCacheInvalidation, _tenantId, created.slug);
      return created;
    } catch (error) {
      logTransactionFailure(this.logger, 'brand', 'create', error);
      throw error;
    }
  }

  async update(id: number, dto: UpdateBrandDto, tenantId: number) {
    const existing = await this.findOne(id, tenantId);
    assertNotArchived(existing, 'updated', 'brands', false);

    try {
      const updated = await runDbOperation(
        () => this.repository.update(id, dto),
        { entity: 'brand' },
      );
      if (!updated) {
        throw new NotFoundException(`Brand with ID ${id} not found`);
      }
      logLifecycleAction(this.logger, 'brand', 'update', id, this.tenantId);
      invalidateHomepageHtmlCache(this.htmlCacheInvalidation, tenantId);
      invalidateBrandHtmlCache(this.htmlCacheInvalidation, tenantId, existing.slug);
      if (updated.slug && updated.slug !== existing.slug) {
        invalidateBrandHtmlCache(this.htmlCacheInvalidation, tenantId, updated.slug);
      }
      return updated;
    } catch (error) {
      logTransactionFailure(this.logger, 'brand', 'update', error);
      throw error;
    }
  }

  async archive(id: number, _tenantId: number) {
    const archived = await this.repository.archive(id);
    if (!archived) {
      throw new NotFoundException(`Brand with ID ${id} not found`);
    }
    logLifecycleAction(this.logger, 'brand', 'archive', id, this.tenantId);
    invalidateHomepageHtmlCache(this.htmlCacheInvalidation, _tenantId);
    invalidateBrandHtmlCache(this.htmlCacheInvalidation, _tenantId, archived.slug);
    return archived;
  }

  /** @deprecated Use archive() */
  async remove(id: number, tenantId: number) {
    return this.archive(id, tenantId);
  }

  async restore(id: number, _tenantId: number) {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundException(`Brand with ID ${id} not found`);
    }
    assertRestorable(existing, 'brands');

    try {
      const restored = await runDbOperation(
        () => this.repository.restore(id),
        { entity: 'brand', restore: true },
      );
      if (!restored) {
        throw new NotFoundException(`Brand with ID ${id} not found`);
      }
      logLifecycleAction(this.logger, 'brand', 'restore', id, this.tenantId);
      invalidateHomepageHtmlCache(this.htmlCacheInvalidation, this.tenantId);
      invalidateBrandHtmlCache(this.htmlCacheInvalidation, this.tenantId, restored.slug);
      return restored;
    } catch (error) {
      logTransactionFailure(this.logger, 'brand', 'restore', error);
      throw error;
    }
  }
}
