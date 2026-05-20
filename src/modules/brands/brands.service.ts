import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { BrandsRepository } from './brands.repository';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';

@Injectable()
export class BrandsService {
  constructor(private readonly repository: BrandsRepository) {}

  async findAll(_tenantId: number) {
    return this.repository.findAll();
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
    await this.findOne(id, tenantId);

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

  async remove(id: number, _tenantId: number) {
    const deleted = await this.repository.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Brand with ID ${id} not found`);
    }
    return deleted;
  }
}
