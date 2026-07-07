import { Kysely } from 'kysely';

/**
 * Align platform feature slug with frontend/backend contract.
 * UI and API use "promotions"; legacy seed used "coupons".
 */
export async function up(db: Kysely<any>): Promise<void> {
  await db
    .updateTable('platform_features')
    .set({
      slug: 'promotions',
      name: 'Promotions',
      description: 'Enable promo code system for promotional offers',
    })
    .where('slug', '=', 'coupons')
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db
    .updateTable('platform_features')
    .set({
      slug: 'coupons',
      name: 'Coupons',
      description: 'Enable coupon code system for promotional offers',
    })
    .where('slug', '=', 'promotions')
    .execute();
}
