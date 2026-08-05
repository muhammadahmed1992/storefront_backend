import { Injectable, NotFoundException, BadRequestException, Optional, Logger } from '@nestjs/common';
import { CategoriesRepository } from './categories.repository';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CategoryListQueryDto } from './dto/category-list-query.dto';
import { ParsedQuery } from '@Common/query/parsed-query.types';
import { buildPaginatedResponse } from '@Common/query/query-response.util';
import { parseCatalogLifecycleFilter } from '@Common/utils/catalog-lifecycle';
import { resolveCategoryListQuery } from './query/category-list-query.resolver';
import { runDbOperation } from '@Common/utils/database-error.util';
import { assertNotArchived, assertRestorable } from '@Common/utils/lifecycle-guards.util';
import { logLifecycleAction, logTransactionFailure } from '@Common/utils/lifecycle-log.util';
import { TenantOwnershipService } from '@Common/services/tenant-ownership.service';
import { tenantLocalStorage } from '@DataAccess/tenant-context/tenant-context';
import { HtmlCacheInvalidationService } from '@Modules/storefront-html/services/html-cache-invalidation.service';
import { invalidateHomepageHtmlCache } from '@Common/utils/invalidate-homepage-cache.util';
import { invalidateCategoryHtmlCache } from '@Common/utils/invalidate-category-html-cache.util';
import {
  CategoryHierarchyNode,
  resolveCategoryAncestorHierarchy,
} from './category-hierarchy.util';

export interface CategoryTree {
  id: number;
  name: string;
  slug: string | null;
  description: string | null;
  imageUrl: string | null;
  parentId: number | null;
  displayOrder: number | null;
  isActive: boolean | null;
  status: string;
  children: CategoryTree[];
}

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(
    private readonly repository: CategoriesRepository,
    private readonly ownership: TenantOwnershipService,
    @Optional()
    private readonly htmlCacheInvalidation?: HtmlCacheInvalidationService,
  ) {}

  private get tenantId(): number | undefined {
    return tenantLocalStorage.getStore()?.id;
  }

  async findAll(_tenantId: number, query: CategoryListQueryDto, pipeParsed?: ParsedQuery) {
    const context = resolveCategoryListQuery(query, pipeParsed);
    const { rows, pagination } = await this.repository.search(context);
    return buildPaginatedResponse(rows, pagination);
  }

  async findTree(tenantId: number, statusInput?: string): Promise<CategoryTree[]> {
    const status = parseCatalogLifecycleFilter(statusInput);
    const categories = await this.repository.findAll(status);
    return this.buildTree(categories);
  }

  async findOne(id: number, _tenantId: number) {
    const category = await this.repository.findById(id);
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    return category;
  }

  async findBySlug(slug: string, _tenantId: number) {
    const category = await this.repository.findBySlug(slug);
    if (!category) {
      throw new NotFoundException(`Category with slug "${slug}" not found`);
    }
    return category;
  }

  async resolveAncestorHierarchy(
    categoryId: number | null | undefined,
  ): Promise<CategoryHierarchyNode[]> {
    return resolveCategoryAncestorHierarchy(this.repository, categoryId);
  }

  async create(dto: CreateCategoryDto, tenantId: number) {
    const { brandIds, ...categoryDto } = dto;

    if (categoryDto.parentId) {
      await this.validateParent(categoryDto.parentId, tenantId);
    }

    if (brandIds?.length) {
      await this.ownership.assertBrandIds(brandIds);
    }

    try {
      const created = await runDbOperation(
        () => this.repository.create(categoryDto, brandIds),
        { entity: 'category' },
      );
      logLifecycleAction(this.logger, 'category', 'create', created.id, this.tenantId);
      invalidateHomepageHtmlCache(this.htmlCacheInvalidation, tenantId);
      invalidateCategoryHtmlCache(this.htmlCacheInvalidation, tenantId, created.slug);
      return created;
    } catch (error) {
      logTransactionFailure(this.logger, 'category', 'create', error);
      throw error;
    }
  }

  async update(id: number, dto: UpdateCategoryDto, tenantId: number) {
    const existing = await this.findOne(id, tenantId);
    assertNotArchived(existing, 'updated', 'categories');

    if (dto.parentId !== undefined) {
      if (dto.parentId === id) {
        throw new BadRequestException('Category cannot be its own parent');
      }
      if (dto.parentId) {
        await this.validateParent(dto.parentId, tenantId);
        await this.checkCircularReference(id, dto.parentId, tenantId);
      }
    }

    const { brandIds, ...categoryDto } = dto;

    if (brandIds !== undefined && brandIds.length) {
      await this.ownership.assertBrandIds(brandIds);
    }

    try {
      const updated = await runDbOperation(
        () => this.repository.update(id, categoryDto, brandIds),
        { entity: 'category' },
      );
      if (!updated) {
        throw new NotFoundException(`Category with ID ${id} not found`);
      }
      logLifecycleAction(this.logger, 'category', 'update', id, this.tenantId);
      invalidateHomepageHtmlCache(this.htmlCacheInvalidation, tenantId);
      invalidateCategoryHtmlCache(this.htmlCacheInvalidation, tenantId, existing.slug);
      if (updated.slug && updated.slug !== existing.slug) {
        invalidateCategoryHtmlCache(this.htmlCacheInvalidation, tenantId, updated.slug);
      }
      return updated;
    } catch (error) {
      logTransactionFailure(this.logger, 'category', 'update', error);
      throw error;
    }
  }

  async archive(id: number, tenantId: number) {
    const children = await this.repository.findChildren(id, 'active');
    if (children.length > 0) {
      throw new BadRequestException('Cannot archive category with child categories');
    }

    const archived = await this.repository.archive(id);
    if (!archived) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    logLifecycleAction(this.logger, 'category', 'archive', id, this.tenantId);
    invalidateHomepageHtmlCache(this.htmlCacheInvalidation, tenantId);
    invalidateCategoryHtmlCache(this.htmlCacheInvalidation, tenantId, archived.slug);
    return archived;
  }

  /** @deprecated Use archive() */
  async remove(id: number, tenantId: number) {
    return this.archive(id, tenantId);
  }

  async restore(id: number, _tenantId: number) {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    assertRestorable(existing, 'categories');

    try {
      const restored = await runDbOperation(
        () => this.repository.restore(id),
        { entity: 'category', restore: true },
      );
      if (!restored) {
        throw new NotFoundException(`Category with ID ${id} not found`);
      }
      logLifecycleAction(this.logger, 'category', 'restore', id, this.tenantId);
      invalidateHomepageHtmlCache(this.htmlCacheInvalidation, this.tenantId);
      invalidateCategoryHtmlCache(this.htmlCacheInvalidation, this.tenantId, restored.slug);
      return restored;
    } catch (error) {
      logTransactionFailure(this.logger, 'category', 'restore', error);
      throw error;
    }
  }

  private buildTree(categories: any[], parentId: number | null = null): CategoryTree[] {
    return categories
      .filter((cat) => cat.parent_id === parentId)
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        imageUrl: cat.image_url,
        parentId: cat.parent_id,
        displayOrder: cat.display_order,
        isActive: cat.is_active,
        status: cat.status,
        children: this.buildTree(categories, cat.id),
      }));
  }

  private async validateParent(parentId: number, _tenantId: number) {
    await this.ownership.assertCategoryId(parentId);
  }

  private async checkCircularReference(
    categoryId: number,
    newParentId: number,
    _tenantId: number,
  ) {
    let currentId: number | null = newParentId;
    const visited = new Set<number>();

    while (currentId !== null) {
      if (currentId === categoryId) {
        throw new BadRequestException('Circular reference detected in category hierarchy');
      }
      if (visited.has(currentId)) {
        break;
      }
      visited.add(currentId);

      const parent = await this.repository.findById(currentId);
      currentId = parent?.parent_id ?? null;
    }
  }
}
