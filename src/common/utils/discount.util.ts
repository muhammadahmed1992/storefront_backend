import { BadRequestException } from '@nestjs/common';
import { roundMoney } from '../../modules/products/utils/pricing.util';

export type DiscountType = 'percent' | 'fixed_amount';

export interface DiscountComputation {
  discountAmount: number;
  totalAfterDiscount: number;
}

export function computeDiscountAmount(
  subtotal: number,
  discountType: string,
  discountValue: number,
  options?: {
    minOrderAmount?: number | null;
    maxDiscountAmount?: number | null;
  },
): DiscountComputation {
  const minOrder = Number(options?.minOrderAmount ?? 0);
  if (subtotal < minOrder) {
    return { discountAmount: 0, totalAfterDiscount: roundMoney(subtotal) };
  }

  let discountAmount = 0;
  if (discountType === 'fixed_amount') {
    discountAmount = discountValue;
  } else {
    discountAmount = subtotal * (discountValue / 100);
  }

  const maxDiscount = options?.maxDiscountAmount;
  if (maxDiscount != null && maxDiscount > 0) {
    discountAmount = Math.min(discountAmount, Number(maxDiscount));
  }

  discountAmount = roundMoney(Math.min(discountAmount, subtotal));
  return {
    discountAmount,
    totalAfterDiscount: roundMoney(Math.max(0, subtotal - discountAmount)),
  };
}

export function assertPositiveDiscount(
  discountType: string | undefined,
  discountValue: number | undefined,
  isActive: boolean,
  label = 'Campaign',
): void {
  if (!isActive) return;

  const value = Number(discountValue ?? 0);
  if (value <= 0) {
    throw new BadRequestException(`${label} discount value must be greater than zero when active.`);
  }

  if (discountType === 'percent' && value > 100) {
    throw new BadRequestException(`${label} percentage discount cannot exceed 100.`);
  }
}
