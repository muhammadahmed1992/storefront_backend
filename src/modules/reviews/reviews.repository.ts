import { Injectable, Inject } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DB } from '@DataAccess/database.types';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { BaseRepository } from '@DataAccess/base.repository';
import { REVENUE_ELIGIBLE_STATUS_ID } from '@Common/utils/order-revenue.util';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface ReviewRow {
  id: number;
  product_id: number;
  user_id: number | null;
  display_name: string;
  title: string | null;
  rating: number;
  comment: string;
  status: string | null;
  verified_purchase: boolean | null;
  helpful_count: number | null;
  created_at: Date | null;
  updated_at: Date | null;
}

export interface ReviewWithUserInfo extends ReviewRow {
  user_first_name: string | null;
  user_last_name: string | null;
  product_name: string | null;
  product_slug: string | null;
}

export interface ProductReviewStats {
  product_id: number;
  average_rating: number;
  total_reviews: number;
  rating_1: number;
  rating_2: number;
  rating_3: number;
  rating_4: number;
  rating_5: number;
}

export interface CreateReviewData {
  product_id: number;
  user_id: number;
  display_name: string;
  rating: number;
  comment: string;
}

export interface UpdateReviewData {
  rating?: number;
  comment?: string;
  status?: ReviewStatus;
}

const DISPLAY_NAME_MAX_LENGTH = 100;

@Injectable()
export class ReviewsRepository extends BaseRepository {
  constructor(@Inject(DATABASE_CONNECTION) db: Kysely<DB>) {
    super(db);
  }

  truncateDisplayName(firstName: string | null | undefined): string {
    const trimmed = (firstName ?? 'Customer').trim() || 'Customer';
    return trimmed.length > DISPLAY_NAME_MAX_LENGTH
      ? trimmed.slice(0, DISPLAY_NAME_MAX_LENGTH)
      : trimmed;
  }

  async getUserFirstName(userId: number): Promise<string | null> {
    const row = await this.db
      .selectFrom('users')
      .select('first_name')
      .where('id', '=', userId)
      .where('tenant_id', '=', this.tenantId)
      .executeTakeFirst();
    return row?.first_name ?? null;
  }

  async isProductReviewable(productId: number): Promise<boolean> {
    const product = await this.db
      .selectFrom('products')
      .select(['id', 'is_active', 'deleted_at'])
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', productId)
      .executeTakeFirst();

    return !!product && product.deleted_at == null && product.is_active === true;
  }

  async findByProduct(
    productId: number,
    options: {
      status?: ReviewStatus | ReviewStatus[];
      rating?: number;
      page?: number;
      limit?: number;
      sortBy?: 'newest' | 'oldest' | 'highest' | 'lowest';
    } = {},
  ): Promise<{ items: ReviewRow[]; total: number }> {
    const { status = 'approved', page = 1, limit = 10, sortBy = 'newest', rating } = options;
    const offset = (page - 1) * limit;

    let query = this.db
      .selectFrom('product_reviews')
      .where('tenant_id', '=', this.tenantId)
      .where('product_id', '=', productId);

    if (Array.isArray(status)) {
      query = query.where('status', 'in', status);
    } else {
      query = query.where('status', '=', status);
    }

    if (rating != null) {
      query = query.where('rating', '=', rating);
    }

    switch (sortBy) {
      case 'oldest':
        query = query.orderBy('created_at', 'asc');
        break;
      case 'highest':
        query = query.orderBy('rating', 'desc').orderBy('created_at', 'desc');
        break;
      case 'lowest':
        query = query.orderBy('rating', 'asc').orderBy('created_at', 'desc');
        break;
      case 'newest':
      default:
        query = query.orderBy('created_at', 'desc');
    }

    let countQuery = this.db
      .selectFrom('product_reviews')
      .select(sql<number>`count(*)::int`.as('count'))
      .where('tenant_id', '=', this.tenantId)
      .where('product_id', '=', productId)
      .where('status', Array.isArray(status) ? 'in' : '=', status);

    if (rating != null) {
      countQuery = countQuery.where('rating', '=', rating);
    }

    const [items, countResult] = await Promise.all([
      query.selectAll().limit(limit).offset(offset).execute(),
      countQuery.executeTakeFirst(),
    ]);

    return {
      items: items as ReviewRow[],
      total: countResult?.count ?? 0,
    };
  }

  /** Tenant-wide approved reviews for storefront testimonials. */
  async findApprovedForStorefront(
    options: {
      page?: number;
      limit?: number;
      sortBy?: 'newest' | 'oldest' | 'highest' | 'lowest';
    } = {},
  ): Promise<{ items: ReviewRow[]; total: number }> {
    const { page = 1, limit = 12, sortBy = 'newest' } = options;
    const offset = (page - 1) * limit;

    let query = this.db
      .selectFrom('product_reviews as pr')
      .innerJoin('products as p', 'p.id', 'pr.product_id')
      .where('pr.tenant_id', '=', this.tenantId)
      .where('p.tenant_id', '=', this.tenantId)
      .where('pr.status', '=', 'approved')
      .where('p.deleted_at', 'is', null)
      .where('p.is_active', '=', true);

    switch (sortBy) {
      case 'oldest':
        query = query.orderBy('pr.created_at', 'asc');
        break;
      case 'highest':
        query = query.orderBy('pr.rating', 'desc').orderBy('pr.created_at', 'desc');
        break;
      case 'lowest':
        query = query.orderBy('pr.rating', 'asc').orderBy('pr.created_at', 'desc');
        break;
      case 'newest':
      default:
        query = query.orderBy('pr.created_at', 'desc');
    }

    const countQuery = this.db
      .selectFrom('product_reviews as pr')
      .innerJoin('products as p', 'p.id', 'pr.product_id')
      .select(sql<number>`count(*)::int`.as('count'))
      .where('pr.tenant_id', '=', this.tenantId)
      .where('p.tenant_id', '=', this.tenantId)
      .where('pr.status', '=', 'approved')
      .where('p.deleted_at', 'is', null)
      .where('p.is_active', '=', true);

    const [items, countResult] = await Promise.all([
      query
        .select([
          'pr.id',
          'pr.product_id',
          'pr.user_id',
          'pr.display_name',
          'pr.title',
          'pr.rating',
          'pr.comment',
          'pr.status',
          'pr.verified_purchase',
          'pr.helpful_count',
          'pr.created_at',
          'pr.updated_at',
        ])
        .limit(limit)
        .offset(offset)
        .execute(),
      countQuery.executeTakeFirst(),
    ]);

    return {
      items: items as ReviewRow[],
      total: countResult?.count ?? 0,
    };
  }

  async findById(id: number): Promise<ReviewRow | null> {
    const result = await this.db
      .selectFrom('product_reviews')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', id)
      .executeTakeFirst();
    return result as ReviewRow | null;
  }

  async findApprovedById(id: number): Promise<ReviewRow | null> {
    const result = await this.db
      .selectFrom('product_reviews')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', id)
      .where('status', '=', 'approved')
      .executeTakeFirst();
    return result as ReviewRow | null;
  }

  async findByUserAndProduct(userId: number, productId: number): Promise<ReviewRow | null> {
    const result = await this.db
      .selectFrom('product_reviews')
      .selectAll()
      .where('tenant_id', '=', this.tenantId)
      .where('user_id', '=', userId)
      .where('product_id', '=', productId)
      .executeTakeFirst();
    return result as ReviewRow | null;
  }

  async getProductStats(productId: number): Promise<ProductReviewStats> {
    const result = await this.db
      .selectFrom('product_reviews')
      .select([
        sql<number>`${productId}`.as('product_id'),
        sql<number>`COALESCE(AVG(rating)::numeric(3,2), 0)`.as('average_rating'),
        sql<number>`COUNT(*)::int`.as('total_reviews'),
        sql<number>`COUNT(*) FILTER (WHERE rating = 1)::int`.as('rating_1'),
        sql<number>`COUNT(*) FILTER (WHERE rating = 2)::int`.as('rating_2'),
        sql<number>`COUNT(*) FILTER (WHERE rating = 3)::int`.as('rating_3'),
        sql<number>`COUNT(*) FILTER (WHERE rating = 4)::int`.as('rating_4'),
        sql<number>`COUNT(*) FILTER (WHERE rating = 5)::int`.as('rating_5'),
      ])
      .where('tenant_id', '=', this.tenantId)
      .where('product_id', '=', productId)
      .where('status', '=', 'approved')
      .executeTakeFirst();

    return {
      product_id: productId,
      average_rating: Number(result?.average_rating ?? 0),
      total_reviews: result?.total_reviews ?? 0,
      rating_1: result?.rating_1 ?? 0,
      rating_2: result?.rating_2 ?? 0,
      rating_3: result?.rating_3 ?? 0,
      rating_4: result?.rating_4 ?? 0,
      rating_5: result?.rating_5 ?? 0,
    };
  }

  async create(data: CreateReviewData): Promise<ReviewRow> {
    const result = await this.db
      .insertInto('product_reviews')
      .values({
        tenant_id: this.tenantId,
        product_id: data.product_id,
        user_id: data.user_id,
        display_name: data.display_name,
        title: null,
        rating: data.rating,
        comment: data.comment,
        verified_purchase: true,
        status: 'pending',
        is_approved: false,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return result as ReviewRow;
  }

  async update(id: number, data: UpdateReviewData): Promise<ReviewRow> {
    const updateData: Record<string, unknown> = {
      updated_at: sql`CURRENT_TIMESTAMP`,
    };

    if (data.rating !== undefined) updateData.rating = data.rating;
    if (data.comment !== undefined) updateData.comment = data.comment;
    if (data.status !== undefined) {
      updateData.status = data.status;
      updateData.is_approved = data.status === 'approved';
    }

    const result = await this.db
      .updateTable('product_reviews')
      .set(updateData)
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirstOrThrow();
    return result as ReviewRow;
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.db
      .deleteFrom('product_reviews')
      .where('tenant_id', '=', this.tenantId)
      .where('id', '=', id)
      .execute();
    return (result[0]?.numDeletedRows ?? 0) > 0;
  }

  async findAllForAdmin(options: {
    status?: ReviewStatus | ReviewStatus[];
    productId?: number;
    search?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<{ items: ReviewWithUserInfo[]; total: number }> {
    const { status, productId, search, page = 1, limit = 20 } = options;
    const offset = (page - 1) * limit;

    let baseQuery = this.db
      .selectFrom('product_reviews as pr')
      .leftJoin('users as u', 'u.id', 'pr.user_id')
      .leftJoin('products as p', 'p.id', 'pr.product_id')
      .where('pr.tenant_id', '=', this.tenantId);

    if (status) {
      if (Array.isArray(status)) {
        baseQuery = baseQuery.where('pr.status', 'in', status);
      } else {
        baseQuery = baseQuery.where('pr.status', '=', status);
      }
    }

    if (productId) {
      baseQuery = baseQuery.where('pr.product_id', '=', productId);
    }

    if (search) {
      baseQuery = baseQuery.where((eb) =>
        eb.or([
          eb('pr.display_name', 'ilike', `%${search}%`),
          eb('pr.comment', 'ilike', `%${search}%`),
          eb('p.name', 'ilike', `%${search}%`),
        ]),
      );
    }

    const [items, countResult] = await Promise.all([
      baseQuery
        .select([
          'pr.id',
          'pr.product_id',
          'pr.user_id',
          'pr.display_name',
          'pr.title',
          'pr.rating',
          'pr.comment',
          'pr.status',
          'pr.verified_purchase',
          'pr.helpful_count',
          'pr.created_at',
          'pr.updated_at',
          'u.first_name as user_first_name',
          'u.last_name as user_last_name',
          'p.name as product_name',
          'p.slug as product_slug',
        ])
        .orderBy('pr.created_at', 'desc')
        .limit(limit)
        .offset(offset)
        .execute(),
      baseQuery
        .select(sql<number>`count(*)::int`.as('count'))
        .executeTakeFirst(),
    ]);

    return {
      items: items as ReviewWithUserInfo[],
      total: countResult?.count ?? 0,
    };
  }

  async bulkUpdateStatus(ids: number[], status: ReviewStatus): Promise<number> {
    const result = await this.db
      .updateTable('product_reviews')
      .set({
        status,
        is_approved: status === 'approved',
        updated_at: sql`CURRENT_TIMESTAMP`,
      })
      .where('tenant_id', '=', this.tenantId)
      .where('id', 'in', ids)
      .execute();
    return Number(result[0]?.numUpdatedRows ?? 0);
  }

  async bulkDelete(ids: number[]): Promise<number> {
    const result = await this.db
      .deleteFrom('product_reviews')
      .where('tenant_id', '=', this.tenantId)
      .where('id', 'in', ids)
      .execute();
    return Number(result[0]?.numDeletedRows ?? 0);
  }

  async hasCompletedPurchase(userId: number, productId: number): Promise<boolean> {
    const result = await this.db
      .selectFrom('orders as o')
      .innerJoin('order_items as oi', 'oi.order_id', 'o.id')
      .select('o.id')
      .where('o.tenant_id', '=', this.tenantId)
      .where('o.user_id', '=', userId)
      .where('oi.product_id', '=', productId)
      .where('o.status_id', '=', REVENUE_ELIGIBLE_STATUS_ID)
      .limit(1)
      .executeTakeFirst();
    return !!result;
  }
}
