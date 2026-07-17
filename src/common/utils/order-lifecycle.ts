import { BadRequestException } from '@nestjs/common';

/** Seeded order_status.id values (seed-initial-data.sql). */
export const ORDER_STATUS_IDS = {
  PENDING: 1,
  PROCESSING: 2,
  SHIPPED: 3,
  DELIVERED: 4,
  CANCELLED: 5,
  REFUNDED: 6,
} as const;

/** Terminal success state in DB is `delivered` (displayed as Completed in ops flow). */
export const ORDER_STATUS_LABELS = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
} as const;

export type OrderStatusLabel =
  (typeof ORDER_STATUS_LABELS)[keyof typeof ORDER_STATUS_LABELS];

const ALLOWED_TRANSITIONS: Readonly<Record<OrderStatusLabel, readonly OrderStatusLabel[]>> = {
  pending: ['processing', 'cancelled'],
  processing: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
  shipped: [],
  refunded: [],
};

export function normalizeOrderStatusLabel(status: string | null | undefined): OrderStatusLabel | null {
  const label = String(status || '').trim().toLowerCase();
  if (!label) return null;
  if (Object.values(ORDER_STATUS_LABELS).includes(label as OrderStatusLabel)) {
    return label as OrderStatusLabel;
  }
  return null;
}

export function assertValidOrderTransition(
  fromStatus: string | null | undefined,
  toStatus: string | null | undefined,
): void {
  const from = normalizeOrderStatusLabel(fromStatus);
  const to = normalizeOrderStatusLabel(toStatus);

  if (!from || !to) {
    throw new BadRequestException('Invalid order status.');
  }

  if (from === to) {
    return;
  }

  const allowed = ALLOWED_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(
      `Invalid order status transition: ${from} -> ${to}.`,
    );
  }
}

export function shouldRestoreInventoryOnCancel(
  fromStatus: string | null | undefined,
  toStatus: string | null | undefined,
): boolean {
  const from = normalizeOrderStatusLabel(fromStatus);
  const to = normalizeOrderStatusLabel(toStatus);
  if (!from || !to || from === to) {
    return false;
  }
  return to === ORDER_STATUS_LABELS.CANCELLED && from !== ORDER_STATUS_LABELS.CANCELLED;
}
