import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { BrandsRepository } from './brands.repository';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';
import {
  getCatalogLifecycleStatus,
  parseCatalogLifecycleFilter,
} from '@Common/utils/catalog-lifecycle';

@Injectable()
export class BrandsService {
  constructor(private readonly repository: BrandsRepository) {}

  async findAll(_tenantId: number, statusInput?: string) {
    const status = parseCatalogLifecycleFilter(statusInput);
    return this.repository.findAll(status);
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
      return await this.repository.create(dto);
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('Brand with this name or slug already exists');
      }
      throw error;
    }
  }

  async update(id: number, dto: UpdateBrandDto, tenantId: number) {
    const existing = await this.findOne(id, tenantId);
    this.assertNotArchived(existing, 'updated');

    try {
      const updated = await this.repository.update(id, dto);
      if (!updated) {
        throw new NotFoundException(`Brand with ID ${id} not found`);
      }
      return updated;
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('Brand with this name or slug already exists');
      }
      throw error;
    }
  }

  async archive(id: number, _tenantId: number) {
    const archived = await this.repository.archive(id);
    if (!archived) {
      throw new NotFoundException(`Brand with ID ${id} not found`);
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
      throw new NotFoundException(`Brand with ID ${id} not found`);
    }
    if (existing.status !== 'deleted') {
      throw new BadRequestException('Only archived brands can be restored');
    }

    const restored = await this.repository.restore(id);
    if (!restored) {
      throw new NotFoundException(`Brand with ID ${id} not found`);
    }
    return restored;
  }

  private assertNotArchived(
    row: { status?: string; deleted_at?: Date | null },
    action: string,
  ) {
    const status = row.status ?? getCatalogLifecycleStatus(true, row.deleted_at ?? null, false);
    if (status === 'deleted') {
      throw new BadRequestException(`Archived brands cannot be ${action}`);
    }
  }
}
