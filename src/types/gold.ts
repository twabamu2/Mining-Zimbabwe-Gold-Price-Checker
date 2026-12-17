export type WeightUnit = 'gram' | 'ounce';

export type ThemeMode = 'dark' | 'light';

export type CalculatorUnit = 'gram' | 'kilogram' | 'ounce';

export type HistoryPeriod = 'daily' | 'weekly' | 'monthly' | 'annual';

export type AppTab = 'home' | 'scan' | 'calculator' | 'history' | 'reports';

export interface GoldPriceItem {
  category: string;
  pricePerGram: number;
  lowConfidence?: boolean;
}

export interface GoldFlyerRecord {
  date: string; // YYYY-MM-DD (storage key)
  currency: string;
  items: GoldPriceItem[];
  notes: string;
  source: 'demo' | 'scanned' | 'manual';
  updatedAt: string;
}

export interface ScanFlyerResponse {
  date: string;
  currency: string;
  items: GoldPriceItem[];
  notes: string;
  errorReason?: string;
}

export type AlertCondition = 'above' | 'below' | 'change_pct';

export interface PriceAlert {
  id: string;
  category: string;
  condition: AlertCondition;
  threshold: number;
  enabled: boolean;
  createdAt: string;
  lastTriggeredAt?: string;
}

export interface TriggeredAlert {
  alertId: string;
  category: string;
  message: string;
  triggeredAt: string;
}
