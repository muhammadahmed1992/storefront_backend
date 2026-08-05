import { DeterministicRng } from './deterministic-rng.util';

export interface VariantShippingProfile {
  sizeLabel: string;
  price: number;
  salePrice?: number;
  stock: number;
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  barcode: string;
}

const STOCK_POOL = [12, 37, 81, 5, 24, 56, 43, 19, 68, 31];

const SIZE_PROFILES: Record<string, string[]> = {
  serum: ['30 ml', '50 ml', '100 ml'],
  cream: ['30 ml', '50 ml'],
  toner: ['100 ml', '200 ml'],
  gel: ['150 ml', '200 ml'],
  foam: ['150 ml', '200 ml'],
  peel: ['30 ml', '50 ml'],
  micellar: ['200 ml', '400 ml'],
  eye: ['15 ml', '20 ml'],
  spot: ['15 ml', '30 ml'],
  default: ['30 ml', '50 ml', '100 ml'],
};

const PRICE_TIERS: Record<string, number[]> = {
  serum: [29.99, 34.99, 39.99],
  cream: [14.99, 19.99, 24.99],
  cleanser: [9.99, 12.99, 15.99],
  toner: [11.99, 14.99, 17.99],
  peel: [24.99, 29.99, 34.99],
  eye: [19.99, 24.99],
  spot: [12.99, 15.99],
  default: [14.99, 19.99, 24.99],
};

const WEIGHT_BY_SIZE: Record<string, number> = {
  '15 ml': 0.08,
  '20 ml': 0.1,
  '30 ml': 0.15,
  '50 ml': 0.22,
  '100 ml': 0.35,
  '150 ml': 0.42,
  '200 ml': 0.48,
  '250 g': 0.3,
  '400 ml': 0.55,
};

const DIMENSIONS_BY_SIZE: Record<string, [number, number, number]> = {
  '15 ml': [3, 3, 10],
  '20 ml': [3.5, 3.5, 11],
  '30 ml': [4, 4, 12],
  '50 ml': [5, 5, 14],
  '100 ml': [6, 6, 16],
  '150 ml': [6, 6, 18],
  '200 ml': [7, 7, 20],
  '400 ml': [8, 8, 22],
  '250 g': [7, 7, 8],
};

function resolveProductFamily(productType: string): string {
  const lower = productType.toLowerCase();
  if (lower.includes('serum')) return 'serum';
  if (lower.includes('eye')) return 'eye';
  if (lower.includes('spot')) return 'spot';
  if (lower.includes('peel')) return 'peel';
  if (lower.includes('micellar')) return 'micellar';
  if (lower.includes('toner') || lower.includes('tonique')) return 'toner';
  if (lower.includes('foam') || lower.includes('gel') || lower.includes('cleans')) return 'cleanser';
  if (lower.includes('cream') || lower.includes('moistur')) return 'cream';
  return 'default';
}

function computeEan13(seed: string): string {
  const digits = seed.replace(/\D/g, '').padStart(12, '0').slice(-12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(digits[i] ?? 0);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return `${digits}${check}`;
}

export function buildVariantProfiles(
  productSlug: string,
  productType: string,
  seed: string,
): VariantShippingProfile[] {
  const family = resolveProductFamily(productType);
  const sizes = SIZE_PROFILES[family] ?? SIZE_PROFILES.default!;
  const prices = PRICE_TIERS[family] ?? PRICE_TIERS.default!;
  const rng = new DeterministicRng(`${seed}:${productSlug}`);

  return sizes.map((sizeLabel, index) => {
    const price = prices[Math.min(index, prices.length - 1)]!;
    const stock = STOCK_POOL[(index + rng.int(0, STOCK_POOL.length - 1)) % STOCK_POOL.length]!;
    const weightKg = WEIGHT_BY_SIZE[sizeLabel] ?? 0.2;
    const [lengthCm, widthCm, heightCm] = DIMENSIONS_BY_SIZE[sizeLabel] ?? [5, 5, 14];
    const barcode = computeEan13(`${productSlug}-${sizeLabel}-${seed}`);

    const profile: VariantShippingProfile = {
      sizeLabel,
      price,
      stock,
      weightKg,
      lengthCm,
      widthCm,
      heightCm,
      barcode,
    };

    if (index === sizes.length - 1 && sizes.length > 1) {
      profile.salePrice = Number((price * 0.9).toFixed(2));
    }

    return profile;
  });
}
