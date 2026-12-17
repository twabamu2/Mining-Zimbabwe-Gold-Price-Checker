import { CalculatorUnit, GoldFlyerRecord, GoldPriceItem, WeightUnit } from '../types/gold';

export const TROY_OZ_IN_GRAMS = 31.1035;
export const KG_IN_GRAMS = 1000;

export function gramToOunce(pricePerGram: number): number {
  return pricePerGram * TROY_OZ_IN_GRAMS;
}

export function ounceToGram(pricePerOunce: number): number {
  return pricePerOunce / TROY_OZ_IN_GRAMS;
}

export function getDisplayPrice(pricePerGram: number, unit: WeightUnit): number {
  return unit === 'ounce' ? gramToOunce(pricePerGram) : pricePerGram;
}

export function formatUSD(amount: number, decimals = 2): string {
  if (!Number.isFinite(amount)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function convertQuantityToGrams(quantity: number, unit: CalculatorUnit): number {
  if (!Number.isFinite(quantity) || quantity < 0) return 0;
  switch (unit) {
    case 'kilogram':
      return quantity * KG_IN_GRAMS;
    case 'ounce':
      return quantity * TROY_OZ_IN_GRAMS;
    case 'gram':
    default:
      return quantity;
  }
}

export function getZimbabweTodayDate(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Harare',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}

export function isFlyerFromToday(dateStr: string): boolean {
  return Boolean(dateStr) && dateStr === getZimbabweTodayDate();
}

export function formatFlyerDate(dateStr: string): string {
  if (!dateStr) return 'Unknown date';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatFlyerTime(isoTimestamp: string): string {
  if (!isoTimestamp) return '';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
}

export function sortCategoriesByPurity(items: GoldPriceItem[]): GoldPriceItem[] {
  return [...items].sort((a, b) => b.pricePerGram - a.pricePerGram);
}

export function getHeadlineItem(flyer: GoldFlyerRecord | undefined): GoldPriceItem | undefined {
  if (!flyer || flyer.items.length === 0) return undefined;
  return sortCategoriesByPurity(flyer.items)[0];
}

export function getAllUniqueCategories(flyers: GoldFlyerRecord[]): string[] {
  const categoryMaxPrice = new Map<string, number>();
  for (const flyer of flyers) {
    for (const item of flyer.items) {
      const existing = categoryMaxPrice.get(item.category) ?? 0;
      if (item.pricePerGram > existing) {
        categoryMaxPrice.set(item.category, item.pricePerGram);
      }
    }
  }
  return Array.from(categoryMaxPrice.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([cat]) => cat);
}

export function getPriceChange(
  currentValue: number | undefined,
  previousValue: number | undefined
): { diff: number; pct: number; direction: 'up' | 'down' | 'flat' } {
  if (
    currentValue === undefined ||
    previousValue === undefined ||
    previousValue === 0
  ) {
    return { diff: 0, pct: 0, direction: 'flat' };
  }
  const diff = currentValue - previousValue;
  const pct = (diff / previousValue) * 100;
  if (Math.abs(diff) < 0.005) {
    return { diff: 0, pct: 0, direction: 'flat' };
  }
  return {
    diff,
    pct,
    direction: diff > 0 ? 'up' : 'down',
  };
}
