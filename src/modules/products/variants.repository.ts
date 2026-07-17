import { Injectable, Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { BaseRepository } from '@DataAccess/base.repository';
import { CreateVariantDto } from './dto/create-variant.dto';
import { ResolvedVariantAttribute } from './products.repository';
import { buildVariantSku } from './utils/variant-sku.builder';

@Injectable()
export class VariantsRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  async findByProduct(productId: number) {
    return this.db
      .selectFrom('product_variants')
      .selectAll()
      .where('product_id', '=', productId)
      .where('tenant_id', '=', this.tenantId)
      .orderBy('created_at', 'asc')
      .execute();
  }

  async findById(productId: number, variantId: number) {
    return this.db
      .selectFrom('product_variants')
      .selectAll()
      .where('id', '=', variantId)
      .where('product_id', '=', productId)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();
  }

  async create(
    productId: number,
    productSlug: string,
    dto: CreateVariantDto,
    resolved: ResolvedVariantAttribute[],
  ) {
    const sku = dto.sku?.trim() || buildVariantSku(productSlug, resolved);

    return await this.db.transaction().execute(async (trx) => {
      const row = await trx
        .insertInto('product_variants')
        .values({
          tenant_id: this.tenantId,
          product_id: productId,
          sku,
          selling_price: String(dto.price),
          trade_price: dto.tradePrice != null ? String(dto.tradePrice) : null,
          discount_percent: this.discountPercentForWrite(dto.discountPercent),
          stock_quantity: dto.stockQuantity ?? 0,
          is_active: dto.isActive ?? true,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      await trx
        .deleteFrom('product_variant_attribute_values')
        .where('variant_id', '=', row.id)
        .execute();

      for (const a of resolved) {
        await trx
          .insertInto('product_variant_attribute_values')
          .values({
            product_id: productId,
            variant_id: row.id,
            attribute_type_id: a.attributeTypeId,
            attribute_value_id: a.attributeValueId,
          })
          .execute();
      }

      return row;
    });
  }

  private discountPercentForWrite(discountPercent?: number | null): string | null {
    if (!this.hasFeature('discounts')) {
      return null;
    }
    return discountPercent != null ? String(discountPercent) : null;
  }

  async update(
    productId: number,
    variantId: number,
    productSlug: string,
    dto: CreateVariantDto,
    resolved: ResolvedVariantAttribute[],
  ) {
    const sku = dto.sku?.trim() || buildVariantSku(productSlug, resolved);

    return await this.db.transaction().execute(async (trx) => {
      const row = await trx
        .updateTable('product_variants')
        .set({
          sku,
          selling_price: String(dto.price),
          trade_price: dto.tradePrice != null ? String(dto.tradePrice) : null,
          discount_percent: dto.discountPercent !== undefined
            ? this.discountPercentForWrite(dto.discountPercent)
            : undefined,
          stock_quantity: dto.stockQuantity,
          is_active: dto.isActive,
        })
        .where('id', '=', variantId)
        .where('product_id', '=', productId)
        .where('tenant_id', '=', this.tenantId)
        .returningAll()
        .executeTakeFirst();

      if (!row) return null;

      await trx
        .deleteFrom('product_variant_attribute_values')
        .where('variant_id', '=', variantId)
        .execute();

      for (const a of resolved) {
        await trx
          .insertInto('product_variant_attribute_values')
          .values({
            product_id: productId,
            variant_id: variantId,
            attribute_type_id: a.attributeTypeId,
            attribute_value_id: a.attributeValueId,
          })
          .execute();
      }

      return row;
    });
  }

  async delete(productId: number, variantId: number) {
    const row = await this.db
      .deleteFrom('product_variants')
      .where('id', '=', variantId)
      .where('product_id', '=', productId)
      .where('tenant_id', '=', this.tenantId)
      .returning('id')
      .executeTakeFirst();
    return !!row;
  }
}
