import {
  BadRequestException,
  ConflictException,
  HttpException,
} from '@nestjs/common';

/** Known partial-unique index constraint names → user-facing messages. */
const CONSTRAINT_MESSAGES: Record<string, string> = {
  categories_tenant_name_active_key: 'Category name already exists',
  categories_tenant_slug_active_key: 'Category slug already exists',
  brands_tenant_name_active_key: 'Brand name already exists',
  brands_tenant_slug_active_key: 'Brand slug already exists',
  products_tenant_sku_active_key: 'Product SKU already exists',
  products_tenant_slug_active_key: 'Product slug already exists',
  marketing_campaigns_tenant_code_active_key: 'Campaign code already exists',
  promo_codes_tenant_code_active_key: 'Promo code already exists',
  users_tenant_email_key: 'An account with this email already exists',
  orders_tenant_order_number_key: 'Order number already exists',
};

const ENTITY_DUPLICATE_MESSAGES: Record<string, string> = {
  category: 'Category name or slug already exists',
  brand: 'Brand name or slug already exists',
  product: 'Product slug already exists',
  campaign: 'Campaign code already exists',
  promo_code: 'Promo code already exists',
  promo: 'Promo code already exists',
  order: 'Could not create order due to a duplicate value',
  user: 'An account with this email already exists',
};

export interface DatabaseErrorContext {
  entity: string;
  /** Set when a restore hits a partial unique index conflict. */
  restore?: boolean;
}

interface PgErrorLike {
  code?: string;
  constraint?: string;
  detail?: string;
}

function asPgError(error: unknown): PgErrorLike | null {
  if (typeof error !== 'object' || error === null) return null;
  const candidate = error as PgErrorLike;
  return candidate.code ? candidate : null;
}

/**
 * Maps PostgreSQL constraint errors to explicit HTTP exceptions.
 * Re-throws existing HttpExceptions unchanged.
 */
export function mapDatabaseError(error: unknown, context: DatabaseErrorContext): never {
  if (error instanceof HttpException) {
    throw error;
  }

  const pg = asPgError(error);
  if (!pg) {
    throw error;
  }

  if (pg.code === '23505') {
    const constraintMsg = pg.constraint ? CONSTRAINT_MESSAGES[pg.constraint] : undefined;
    if (context.restore) {
      const base =
        constraintMsg ??
        ENTITY_DUPLICATE_MESSAGES[context.entity] ??
        'An active record with the same unique value already exists';
      throw new ConflictException(
        `Cannot restore: ${base.replace(/ already exists$/i, '')} is already in use by an active record`,
      );
    }

    throw new ConflictException(
      constraintMsg ??
        ENTITY_DUPLICATE_MESSAGES[context.entity] ??
        `${context.entity} already exists`,
    );
  }

  if (pg.code === '23503') {
    throw new BadRequestException(
      `Cannot complete ${context.entity} operation: a related record was not found`,
    );
  }

  throw error;
}

/** Runs an async DB operation and maps Postgres errors centrally. */
export async function runDbOperation<T>(
  operation: () => Promise<T>,
  context: DatabaseErrorContext,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    mapDatabaseError(error, context);
  }
}
