import { GoldFlyerRecord, PriceAlert, ThemeMode, WeightUnit } from '../types/gold';

const FLYERS_KEY = 'mz_gold_desk_flyers_v1';
const ALERTS_KEY = 'mz_gold_desk_alerts_v1';
const UNIT_KEY = 'mz_gold_desk_unit_v1';
const THEME_KEY = 'mz_gold_desk_theme_v1';
const DEMO_CLEARED_KEY = 'mz_gold_desk_demo_cleared_v1';

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildDemoFlyers(): GoldFlyerRecord[] {
  const today = new Date();
  const records: GoldFlyerRecord[] = [];

  // 10 representative dates across 1 year for Daily/Weekly/Monthly/Annual coverage
  const offsetsDays = [360, 270, 180, 90, 45, 21, 14, 7, 1, 0];

  offsetsDays.forEach((daysAgo, index) => {
    const d = new Date(today);
    d.setDate(today.getDate() - daysAgo);
    const dateStr = toISODate(d);

    // Realistic upward gold progression from ~$71.20/g a year ago to ~$86.45/g today
    const progress = index / (offsetsDays.length - 1);
    const wave = Math.sin(index * 0.85) * 0.95 + Math.cos(index * 0.45) * 0.45;
    const base24k = Number((71.4 + progress * 15.05 + wave).toFixed(2));
    const p22k = Number((base24k * 0.916).toFixed(2));
    const p21k = Number((base24k * 0.875).toFixed(2));
    const p18k = Number((base24k * 0.75).toFixed(2));

    records.push({
      date: dateStr,
      currency: 'USD',
      items: [
        { category: '24K', pricePerGram: base24k },
        { category: '22K', pricePerGram: p22k },
        { category: '21K', pricePerGram: p21k },
        { category: '18K', pricePerGram: p18k },
      ],
      notes:
        daysAgo === 0
          ? 'Fidelity Printers & Refiners daily buying rates. Applicable to standard verified bullion & small-scale deliveries.'
          : 'Fidelity Printers & Refiners daily reference schedule.',
      source: 'demo',
      updatedAt: d.toISOString(),
    });
  });

  return records;
}

export function buildDemoAlerts(): PriceAlert[] {
  return [
    {
      id: 'demo-alert-1',
      category: '24K',
      condition: 'above',
      threshold: 88.0,
      enabled: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-alert-2',
      category: '22K',
      condition: 'change_pct',
      threshold: 1.5,
      enabled: true,
      createdAt: new Date().toISOString(),
    },
  ];
}

export const storage = {
  getFlyers(): GoldFlyerRecord[] {
    try {
      const raw = localStorage.getItem(FLYERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, GoldFlyerRecord>;
        return Object.values(parsed).sort((a, b) => b.date.localeCompare(a.date));
      }

      const cleared = localStorage.getItem(DEMO_CLEARED_KEY) === 'true';
      if (cleared) return [];

      const demo = buildDemoFlyers();
      const map: Record<string, GoldFlyerRecord> = {};
      for (const item of demo) {
        map[item.date] = item;
      }
      localStorage.setItem(FLYERS_KEY, JSON.stringify(map));
      return demo.sort((a, b) => b.date.localeCompare(a.date));
    } catch {
      return [];
    }
  },

  saveFlyer(record: GoldFlyerRecord): GoldFlyerRecord[] {
    const map: Record<string, GoldFlyerRecord> = {};
    for (const existing of this.getFlyers()) {
      map[existing.date] = existing;
    }
    map[record.date] = {
      ...record,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(FLYERS_KEY, JSON.stringify(map));
    return Object.values(map).sort((a, b) => b.date.localeCompare(a.date));
  },

  deleteFlyer(date: string): GoldFlyerRecord[] {
    const map: Record<string, GoldFlyerRecord> = {};
    for (const existing of this.getFlyers()) {
      if (existing.date !== date) {
        map[existing.date] = existing;
      }
    }
    localStorage.setItem(FLYERS_KEY, JSON.stringify(map));
    if (Object.keys(map).length === 0) {
      localStorage.setItem(DEMO_CLEARED_KEY, 'true');
    }
    return Object.values(map).sort((a, b) => b.date.localeCompare(a.date));
  },

  clearDemoData(): GoldFlyerRecord[] {
    const remaining = this.getFlyers().filter((f) => f.source !== 'demo');
    const map: Record<string, GoldFlyerRecord> = {};
    for (const f of remaining) {
      map[f.date] = f;
    }
    localStorage.setItem(FLYERS_KEY, JSON.stringify(map));
    localStorage.setItem(DEMO_CLEARED_KEY, 'true');
    return remaining.sort((a, b) => b.date.localeCompare(a.date));
  },

  restoreDemoData(): GoldFlyerRecord[] {
    localStorage.removeItem(DEMO_CLEARED_KEY);
    const map: Record<string, GoldFlyerRecord> = {};
    for (const existing of this.getFlyers()) {
      map[existing.date] = existing;
    }
    for (const demo of buildDemoFlyers()) {
      if (!map[demo.date]) {
        map[demo.date] = demo;
      }
    }
    localStorage.setItem(FLYERS_KEY, JSON.stringify(map));
    return Object.values(map).sort((a, b) => b.date.localeCompare(a.date));
  },

  hasDemoData(flyers: GoldFlyerRecord[]): boolean {
    return flyers.some((f) => f.source === 'demo');
  },

  getAlerts(): PriceAlert[] {
    try {
      const raw = localStorage.getItem(ALERTS_KEY);
      if (raw) {
        return JSON.parse(raw) as PriceAlert[];
      }
      const cleared = localStorage.getItem(DEMO_CLEARED_KEY) === 'true';
      if (cleared) return [];
      const demoAlerts = buildDemoAlerts();
      localStorage.setItem(ALERTS_KEY, JSON.stringify(demoAlerts));
      return demoAlerts;
    } catch {
      return [];
    }
  },

  saveAlerts(alerts: PriceAlert[]): void {
    localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts));
  },

  getUnit(): WeightUnit {
    const val = localStorage.getItem(UNIT_KEY);
    return val === 'ounce' ? 'ounce' : 'gram';
  },

  saveUnit(unit: WeightUnit): void {
    localStorage.setItem(UNIT_KEY, unit);
  },

  getTheme(): ThemeMode {
    const val = localStorage.getItem(THEME_KEY);
    return val === 'light' ? 'light' : 'dark';
  },

  saveTheme(theme: ThemeMode): void {
    localStorage.setItem(THEME_KEY, theme);
  },
};
