import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { CategoriesRepository } from './categories.repository';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

export interface CategoryTree {
  id: number;
  name: string;
  slug: string | null;
  description: string | null;
  imageUrl: string | null;
  parentId: number | null;
  displayOrder: number | null;
  isActive: boolean | null;
  children: CategoryTree[];
}

@Injectable()
export class CategoriesService {
  constructor(private readonly repository: CategoriesRepository) {}

  /**
   * Get all categories as flat list
   */
  async findAll(_tenantId: number) {
    return this.repository.findAll();
  }

  /**
   * Get categories as hierarchical tree
   */
  async findTree(tenantId: number): Promise<CategoryTree[]> {
    const categories = await this.repository.findAll();
    return this.buildTree(categories);
  }

  /**
   * Get single category by ID
   */
  async findOne(id: number, tenantId: number) {
    const category = await this.repository.findById(id);
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    return category;
  }

  /**
   * Get category by slug
   */
  async findBySlug(slug: string, tenantId: number) {
    const category = await this.repository.findBySlug(slug);
    if (!category) {
      throw new NotFoundException(`Category with slug "${slug}" not found`);
    }
    return category;
  }

  /**
   * Create new category
   */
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
        // Unique constraint violation
        throw new BadRequestException('Category with this name or slug already exists');
      }
      throw error;
    }
  }

  /**
   * Update category
   */
  async update(id: number, dto: UpdateCategoryDto, tenantId: number) {
    // Check category exists
    await this.findOne(id, tenantId);

    // Validate parent if being changed
    if (dto.parentId !== undefined) {
      if (dto.parentId === id) {
        throw new BadRequestException('Category cannot be its own parent');
      }
      if (dto.parentId) {
        await this.validateParent(dto.parentId, tenantId);
        // Check for circular reference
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

  /**
   * Delete category (soft delete)
   */
  async remove(id: number, tenantId: number) {
    // Check if category has children
    const children = await this.repository.findChildren(id);
    if (children.length > 0) {
      throw new BadRequestException('Cannot delete category with child categories');
    }

    const deleted = await this.repository.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    return deleted;
  }

  /**
   * Build hierarchical tree from flat list
   */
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
        children: this.buildTree(categories, cat.id),
      }));
  }

  /**
   * Validate parent category exists
   */
  private async validateParent(parentId: number, tenantId: number) {
    const parent = await this.repository.findById(parentId);
    if (!parent) {
      throw new BadRequestException(`Parent category with ID ${parentId} not found`);
    }
  }

  /**
   * Check for circular reference in category hierarchy
   */
  private async checkCircularReference(
    categoryId: number,
    newParentId: number,
    tenantId: number,
  ) {
    let currentId: number | null = newParentId;
    const visited = new Set<number>();

    while (currentId !== null) {
      if (currentId === categoryId) {
        throw new BadRequestException('Circular reference detected in category hierarchy');
      }
      if (visited.has(currentId)) {
        break; // Prevent infinite loop
      }
      visited.add(currentId);

      const parent = await this.repository.findById(currentId);
      currentId = parent?.parent_id || null;
    }
  }
}
