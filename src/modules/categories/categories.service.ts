import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { CategoriesRepository } from './categories.repository';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import {
  getCatalogLifecycleStatus,
  parseCatalogLifecycleFilter,
} from '@Common/utils/catalog-lifecycle';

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
  constructor(private readonly repository: CategoriesRepository) {}

  async findAll(_tenantId: number, statusInput?: string) {
    const status = parseCatalogLifecycleFilter(statusInput);
    return this.repository.findAll(status);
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

  async create(dto: CreateCategoryDto, tenantId: number) {
    const { brandIds, ...categoryDto } = dto;

    if (categoryDto.parentId) {
      await this.validateParent(categoryDto.parentId, tenantId);
    }

    try {
      const created = await this.repository.create(categoryDto);
      if (brandIds !== undefined) {
        await this.repository.syncBrandLinks(created.id, brandIds);
      }
      return created;
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('Category with this name or slug already exists');
      }
      throw error;
    }
  }

  async update(id: number, dto: UpdateCategoryDto, tenantId: number) {
    const existing = await this.findOne(id, tenantId);
    this.assertNotArchived(existing, 'updated');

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

    try {
      const updated = await this.repository.update(id, categoryDto);
      if (!updated) {
        throw new NotFoundException(`Category with ID ${id} not found`);
      }
      if (brandIds !== undefined) {
        await this.repository.syncBrandLinks(id, brandIds);
      }
      return updated;
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('Category with this name or slug already exists');
      }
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
    if (existing.status !== 'deleted') {
      throw new BadRequestException('Only archived categories can be restored');
    }

    const restored = await this.repository.restore(id);
    if (!restored) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    return restored;
  }

  private assertNotArchived(
    row: { status?: string; deleted_at?: Date | null; is_active?: boolean | null },
    action: string,
  ) {
    const status =
      row.status ??
      getCatalogLifecycleStatus(row.is_active, row.deleted_at ?? null);
    if (status === 'deleted') {
      throw new BadRequestException(`Archived categories cannot be ${action}`);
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
    const parent = await this.repository.findById(parentId);
    if (!parent || parent.status === 'deleted') {
      throw new BadRequestException(`Parent category with ID ${parentId} not found`);
    }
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
