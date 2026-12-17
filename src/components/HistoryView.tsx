import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ImagePlus,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DailyCalendarSection } from './DailyCalendarSection';
import {
  formatFlyerDate,
  formatUSD,
  getAllUniqueCategories,
  getDisplayPrice,
  getPriceChange,
} from '../lib/gold';
import {
  AppTab,
  GoldFlyerRecord,
  HistoryPeriod,
  ThemeMode,
  WeightUnit,
} from '../types/gold';

interface HistoryViewProps {
  flyers: GoldFlyerRecord[];
  unit: WeightUnit;
  onChangeUnit: (unit: WeightUnit) => void;
  onDeleteFlyer: (date: string) => void;
  onNavigate: (tab: AppTab) => void;
  isAdmin: boolean;
  theme: ThemeMode;
}

const PERIODS: Array<{ id: HistoryPeriod; label: string; days: number }> = [
  { id: 'daily', label: 'Daily', days: 14 },
  { id: 'weekly', label: 'Weekly', days: 60 },
  { id: 'monthly', label: 'Monthly', days: 180 },
  { id: 'annual', label: 'Annual', days: 365 },
];

export const HistoryView: React.FC<HistoryViewProps> = ({
  flyers,
  unit,
  onChangeUnit,
  onDeleteFlyer,
  onNavigate,
  isAdmin,
  theme,
}) => {
  const categories = useMemo(() => getAllUniqueCategories(flyers), [flyers]);
  const [selectedCategory, setSelectedCategory] = useState<string>(categories[0] || '24K');
  const [period, setPeriod] = useState<HistoryPeriod>('monthly');
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(null);

  const activeCategory = categories.includes(selectedCategory)
    ? selectedCategory
    : categories[0] || '';

  const chartSeries = useMemo(() => {
    const periodMeta = PERIODS.find((p) => p.id === period) ?? PERIODS[2];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - periodMeta.days);
    const cutoffIso = cutoff.toISOString().slice(0, 10);

    const chronological = [...flyers]
      .filter((f) => f.date >= cutoffIso)
      .sort((a, b) => a.date.localeCompare(b.date));

    const points = chronological
      .map((f) => {
        const match = f.items.find((i) => i.category === activeCategory);
        if (!match) return null;
        return {
          date: f.date,
          shortDate: formatFlyerDate(f.date).replace(/,\s*\d{4}$/, ''),
          price: Number(getDisplayPrice(match.pricePerGram, unit).toFixed(2)),
          perGram: match.pricePerGram,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    if (points.length < 2 && flyers.length >= 2) {
      return [...flyers]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((f) => {
          const match = f.items.find((i) => i.category === activeCategory);
          if (!match) return null;
          return {
            date: f.date,
            shortDate: formatFlyerDate(f.date).replace(/,\s*\d{4}$/, ''),
            price: Number(getDisplayPrice(match.pricePerGram, unit).toFixed(2)),
            perGram: match.pricePerGram,
          };
        })
        .filter((p): p is NonNullable<typeof p> => p !== null);
    }

    return points;
  }, [flyers, period, activeCategory, unit]);

  if (flyers.length === 0) {
    return (
      <div className="animate-screen-enter">
        <div className="luxury-card p-8 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[#B8902F]/15 border border-[#B8902F]/35 dark:border-[#F2D27A]/30 flex items-center justify-center">
            <TrendingUp className="w-6 h-6 text-[#966D15] dark:text-[#F2D27A]" />
          </div>
          <h2 className="font-display-serif text-xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
            No Price History Yet
          </h2>
          <p className="text-sm text-[#5A564E] dark:text-[#9A968E] mt-2 mb-5">
            {isAdmin
              ? 'Save your first scanned Fidelity flyer to unlock historical trend charts, highs, lows, and period comparisons.'
              : 'Historical trend charts will appear here once Fidelity flyer records are available.'}
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl gold-gradient-bg text-[#0B0B0C] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              Upload First Flyer
            </button>
          )}
        </div>
      </div>
    );
  }

  const latestPoint = chartSeries[chartSeries.length - 1];
  const firstPoint = chartSeries[0];
  const periodChange = getPriceChange(latestPoint?.price, firstPoint?.price);
  const pricesOnly = chartSeries.map((d) => d.price);
  const periodHigh = pricesOnly.length ? Math.max(...pricesOnly) : 0;
  const periodLow = pricesOnly.length ? Math.min(...pricesOnly) : 0;

  const isDark = theme === 'dark';
  const chartStroke = isDark ? '#F2D27A' : '#966D15';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(20,20,22,0.08)';
  const axisColor = isDark ? '#9A968E' : '#5A564E';

  return (
    <div className="animate-screen-enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display-serif text-2xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
            Price History &amp; Trends
          </h2>
          <p className="text-xs sm:text-sm text-[#5A564E] dark:text-[#9A968E] mt-0.5">
            Historical Fidelity gold movements stored by flyer date.
          </p>
        </div>

        {/* Unit toggle */}
        <div className="flex items-center p-1 rounded-xl bg-white dark:bg-[#151517] border border-black/[0.08] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => onChangeUnit('gram')}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
              unit === 'gram'
                ? 'gold-gradient-bg text-[#0B0B0C] font-semibold'
                : 'text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB]'
            }`}
          >
            USD / g
          </button>
          <button
            type="button"
            onClick={() => onChangeUnit('ounce')}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
              unit === 'ounce'
                ? 'gold-gradient-bg text-[#0B0B0C] font-semibold'
                : 'text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB]'
            }`}
          >
            USD / oz t
          </button>
        </div>
      </div>

      {/* Period & Category Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center p-1 rounded-xl bg-white dark:bg-[#151517] border border-black/[0.08] dark:border-white/[0.08] overflow-x-auto">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`min-h-[44px] px-4 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                period === p.id
                  ? 'gold-gradient-bg text-[#0B0B0C] font-semibold'
                  : 'text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeCategory === cat
                  ? 'bg-[#B8902F]/15 dark:bg-[#B8902F]/20 border-[#B8902F] dark:border-[#F2D27A]/60 text-[#8F6714] dark:text-[#F2D27A]'
                  : 'bg-white dark:bg-[#151517] border-black/[0.09] dark:border-white/[0.08] text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Period KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="luxury-card p-4">
          <div className="text-xs text-[#5A564E] dark:text-[#9A968E]">
            Latest ({activeCategory})
          </div>
          <div className="font-display-serif text-2xl font-bold text-[#966D15] dark:text-[#F2D27A] tabular-nums mt-1">
            {formatUSD(latestPoint?.price ?? 0)}
          </div>
        </div>

        <div className="luxury-card p-4">
          <div className="text-xs text-[#5A564E] dark:text-[#9A968E]">Period Change</div>
          <div
            className={`font-mono text-base sm:text-lg font-semibold tabular-nums mt-1.5 flex items-center gap-1 ${
              periodChange.direction === 'up'
                ? 'text-[#1E8F4E]'
                : periodChange.direction === 'down'
                ? 'text-[#D64545]'
                : 'text-[#5A564E] dark:text-[#9A968E]'
            }`}
          >
            {periodChange.direction === 'up' && <ArrowUpRight className="w-4 h-4 shrink-0" />}
            {periodChange.direction === 'down' && <ArrowDownRight className="w-4 h-4 shrink-0" />}
            <span>
              {periodChange.diff >= 0 ? '+' : ''}
              {formatUSD(periodChange.diff)} ({periodChange.pct >= 0 ? '+' : ''}
              {periodChange.pct.toFixed(1)}%)
            </span>
          </div>
        </div>

        <div className="luxury-card p-4">
          <div className="text-xs text-[#5A564E] dark:text-[#9A968E]">Period High</div>
          <div className="font-mono text-lg sm:text-xl font-semibold text-[#141416] dark:text-[#F5F2EB] tabular-nums mt-1.5">
            {formatUSD(periodHigh)}
          </div>
        </div>

        <div className="luxury-card p-4">
          <div className="text-xs text-[#5A564E] dark:text-[#9A968E]">Period Low</div>
          <div className="font-mono text-lg sm:text-xl font-semibold text-[#141416] dark:text-[#F5F2EB] tabular-nums mt-1.5">
            {formatUSD(periodLow)}
          </div>
        </div>
      </div>

      {/* Main Chart */}
      <section className="luxury-card p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display-serif text-lg font-semibold text-[#141416] dark:text-[#F5F2EB]">
            {activeCategory} Price Curve ({unit === 'gram' ? 'USD / Gram' : 'USD / Troy Oz'})
          </h3>
          <span className="text-xs text-[#5A564E] dark:text-[#9A968E] font-mono tabular-nums">
            {chartSeries.length} records
          </span>
        </div>

        <div className="h-72 sm:h-80 w-full">
          {chartSeries.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="historyGoldArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartStroke} stopOpacity={0.32} />
                    <stop offset="100%" stopColor="#B8902F" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="shortDate"
                  stroke={axisColor}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke={axisColor}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => `$${v}`}
                  width={56}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#151517' : '#FFFFFF',
                    border: isDark
                      ? '1px solid rgba(242,210,122,0.3)'
                      : '1px solid rgba(184,144,47,0.35)',
                    borderRadius: '14px',
                    fontSize: '12px',
                    color: isDark ? '#F5F2EB' : '#141416',
                  }}
                  formatter={(val) => [
                    formatUSD(Number(val ?? 0)),
                    unit === 'gram' ? 'Per Gram' : 'Per Troy Oz',
                  ]}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.date
                      ? formatFlyerDate(payload[0].payload.date)
                      : ''
                  }
                />
                <Area
                  type="monotone"
                  dataKey="price"
                  stroke={chartStroke}
                  strokeWidth={2.5}
                  fill="url(#historyGoldArea)"
                  activeDot={{
                    r: 5,
                    fill: chartStroke,
                    stroke: isDark ? '#0B0B0C' : '#FFFFFF',
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-[#5A564E] dark:text-[#9A968E]">
              No data available for {activeCategory} in this period.
            </div>
          )}
        </div>
      </section>

      {/* Daily Calendar Sync & Date Inspector */}
      <DailyCalendarSection flyers={flyers} unit={unit} />

      {/* Saved Flyers Ledger */}
      <section className="luxury-card p-5 sm:p-6">
        <h3 className="font-display-serif text-lg font-semibold text-[#141416] dark:text-[#F5F2EB] mb-4">
          Saved Flyers Archive
        </h3>
        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
          {flyers.map((flyer) => (
            <div
              key={flyer.date}
              className="py-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#141416] dark:text-[#F5F2EB]">
                  <span>{formatFlyerDate(flyer.date)}</span>
                  <span aria-hidden="true" className="text-black/20 dark:text-white/20">·</span>
                  <span className="text-xs font-normal text-[#5A564E] dark:text-[#9A968E] capitalize">
                    {flyer.source}
                  </span>
                </div>
                <div className="text-xs text-[#35322C] dark:text-[#D5CFC2] font-mono tabular-nums mt-1 flex flex-wrap gap-x-3 gap-y-1">
                  {flyer.items.map((item) => (
                    <span key={item.category}>
                      {item.category}: {formatUSD(getDisplayPrice(item.pricePerGram, unit))}
                    </span>
                  ))}
                </div>
              </div>

              {isAdmin &&
                (confirmDeleteDate === flyer.date ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteFlyer(flyer.date);
                        setConfirmDeleteDate(null);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[#D64545] text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteDate(null)}
                      className="min-h-[44px] px-3 rounded-xl border border-black/[0.12] dark:border-white/[0.12] text-xs text-[#35322C] dark:text-[#D5CFC2] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteDate(flyer.date)}
                    aria-label={`Delete flyer for ${flyer.date}`}
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#5A564E] dark:text-[#9A968E] hover:text-[#D64545] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ))}
            </div>
          ))}
        </div>
      </section>

      <p className="text-[11px] text-[#5A564E] dark:text-[#9A968E] text-center px-4">
        Prices are extracted from Fidelity flyers for information only. Always verify against the official flyer.
      </p>
    </div>
  );
};
