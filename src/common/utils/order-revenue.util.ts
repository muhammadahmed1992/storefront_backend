import {
  ORDER_STATUS_IDS,
  ORDER_STATUS_LABELS,
  OrderStatusLabel,
  normalizeOrderStatusLabel,
} from './order-lifecycle';

/** DB status_id for revenue-eligible (Completed) orders. */
export const REVENUE_ELIGIBLE_STATUS_ID = ORDER_STATUS_IDS.DELIVERED;

/** Whether an order status counts toward revenue (Completed = delivered in DB). */
export function isRevenueEligibleStatusId(statusId: number | null | undefined): boolean {
  return Number(statusId) === REVENUE_ELIGIBLE_STATUS_ID;
}

export function isRevenueEligibleStatusLabel(
  status: string | null | undefined,
): boolean {
  return normalizeOrderStatusLabel(status) === ORDER_STATUS_LABELS.DELIVERED;
}

/**
 * Promo usage delta on status transition.
 * +1 when order becomes completed; -1 when completed order is cancelled.
 */
export function promoUsageDeltaOnTransition(
  fromStatus: string | null | undefined,
  toStatus: string | null | undefined,
): number {
  const from = normalizeOrderStatusLabel(fromStatus);
  const to = normalizeOrderStatusLabel(toStatus);
  if (!from || !to || from === to) return 0;

  if (to === ORDER_STATUS_LABELS.DELIVERED && from !== ORDER_STATUS_LABELS.DELIVERED) {
    return 1;
  }
  if (from === ORDER_STATUS_LABELS.DELIVERED && to === ORDER_STATUS_LABELS.CANCELLED) {
    return -1;
  }
  return 0;
}

/** Extract promo code stored in order notes at checkout. */
export function extractPromoCodeFromOrderNotes(
  notes: string | null | undefined,
): string | null {
  if (!notes) return null;
  const match = notes.match(/Promo:\s*([^\s(]+)/i);
  return match?.[1]?.trim() || null;
}

export function revenueEligibleStatusLabel(): OrderStatusLabel {
  return ORDER_STATUS_LABELS.DELIVERED;
}
