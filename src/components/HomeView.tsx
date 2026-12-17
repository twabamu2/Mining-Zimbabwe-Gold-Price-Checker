import React, { useRef } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Calendar,
  CalendarPlus,
  Download,
  ImagePlus,
  Moon,
  RotateCcw,
  Share2,
  Sun,
  Trash2,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useCountUp } from '../hooks/useCountUp';
import {
  downloadDailyCalendarIcs,
  getGoogleCalendarDailySyncUrl,
} from '../lib/calendarSync';
import {
  formatFlyerDate,
  formatFlyerTime,
  formatUSD,
  getDisplayPrice,
  getHeadlineItem,
  getPriceChange,
  getZimbabweTodayDate,
  gramToOunce,
  isFlyerFromToday,
  sortCategoriesByPurity,
} from '../lib/gold';
import { AppTab, GoldFlyerRecord, ThemeMode, WeightUnit } from '../types/gold';

interface HomeViewProps {
  flyers: GoldFlyerRecord[];
  unit: WeightUnit;
  onChangeUnit: (unit: WeightUnit) => void;
  onNavigate: (tab: AppTab) => void;
  onOpenShare: () => void;
  onOpenAlerts: () => void;
  activeAlertsCount: number;
  hasDemoData: boolean;
  onClearDemoData: () => void;
  onRestoreDemoData: () => void;
  onQuickUploadFile: (file: File) => void;
  isAdmin: boolean;
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  flyers,
  unit,
  onChangeUnit,
  onNavigate,
  onOpenShare,
  onOpenAlerts,
  activeAlertsCount,
  hasDemoData,
  onClearDemoData,
  onRestoreDemoData,
  onQuickUploadFile,
  isAdmin,
  theme,
  onSetTheme,
}) => {
  const quickUploadRef = useRef<HTMLInputElement>(null);
  const latestFlyer = flyers[0];
  const previousFlyer = flyers[1];
  const headline = getHeadlineItem(latestFlyer);
  const previousHeadline = previousFlyer?.items.find(
    (i) => i.category === headline?.category
  );

  const rawHeadlineDisplay = headline
    ? getDisplayPrice(headline.pricePerGram, unit)
    : 0;
  const animatedHeadline = useCountUp(rawHeadlineDisplay, 420);

  const headlineChange = getPriceChange(
    headline ? getDisplayPrice(headline.pricePerGram, unit) : undefined,
    previousHeadline ? getDisplayPrice(previousHeadline.pricePerGram, unit) : undefined
  );

  const sparkData = [...flyers]
    .slice(0, 12)
    .reverse()
    .map((f) => {
      const cat = headline?.category ?? '24K';
      const match = f.items.find((i) => i.category === cat) ?? f.items[0];
      return {
        date: f.date,
        value: match ? Number(getDisplayPrice(match.pricePerGram, unit).toFixed(2)) : 0,
      };
    });

  if (!latestFlyer || !headline) {
    return (
      <div className="animate-screen-enter space-y-6">
        <section className="luxury-card-gold p-6 sm:p-10 text-center max-w-xl mx-auto">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#B8902F]/15 border border-[#B8902F]/35 dark:border-[#F2D27A]/30 flex items-center justify-center">
            <ImagePlus className="w-7 h-7 text-[#966D15] dark:text-[#F2D27A]" />
          </div>
          <h2 className="font-display-serif text-2xl font-semibold text-[#141416] dark:text-[#F5F2EB] mb-2">
            No Fidelity Gold Prices Saved Yet
          </h2>
          <p className="text-sm text-[#5A564E] dark:text-[#9A968E] leading-relaxed mb-6">
            {isAdmin
              ? "Upload today's Fidelity Printers and Refiners flyer to extract daily USD gold prices, track history, and run valuations."
              : 'Official Fidelity Printers and Refiners daily gold rates will appear here once published by an administrator.'}
          </p>
          {isAdmin && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl gold-gradient-bg text-[#0B0B0C] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                Upload Fidelity Flyer
              </button>
              <button
                type="button"
                onClick={onRestoreDemoData}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-white dark:bg-[#151517] hover:border-[#B8902F]/50 dark:hover:border-[#F2D27A]/40 text-[#141416] dark:text-[#F5F2EB] font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A]" />
                Load Demo Schedule
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  const sortedItems = sortCategoriesByPurity(latestFlyer.items);
  const updatedTimeText = formatFlyerTime(latestFlyer.updatedAt);
  const sparkStroke = theme === 'dark' ? '#F2D27A' : '#966D15';
  const tooltipStyle =
    theme === 'dark'
      ? {
          backgroundColor: '#151517',
          border: '1px solid rgba(242,210,122,0.25)',
          borderRadius: '12px',
          fontSize: '11px',
          color: '#F5F2EB',
        }
      : {
          backgroundColor: '#FFFFFF',
          border: '1px solid rgba(184,144,47,0.35)',
          borderRadius: '12px',
          fontSize: '11px',
          color: '#141416',
        };

  return (
    <div className="animate-screen-enter space-y-6">
      {/* Demo data notice bar (Admin only) */}
      {hasDemoData && isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-[16px] bg-white dark:bg-[#151517] border border-[#B8902F]/30 dark:border-[#F2D27A]/20 text-xs">
          <div className="flex items-center gap-2 text-[#35322C] dark:text-[#D5CFC2]">
            <span className="font-semibold text-[#966D15] dark:text-[#F2D27A]">Demo data</span>
            <span aria-hidden="true">·</span>
            <span>Seeded Fidelity schedule active for charts &amp; testing</span>
          </div>
          <button
            type="button"
            onClick={onClearDemoData}
            className="min-h-[44px] px-3 rounded-xl border border-black/[0.1] dark:border-white/[0.1] hover:border-[#D64545]/60 text-[#35322C] dark:text-[#E5E0D5] hover:text-[#D64545] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Demo Data
          </button>
        </div>
      )}

      {/* Full-Width Hero Card */}
      <section className="luxury-card-gold p-5 sm:p-7 flex flex-col justify-between">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs text-[#5A564E] dark:text-[#9A968E]">
                Fidelity Printers &amp; Refiners · {formatFlyerDate(latestFlyer.date)}
              </p>
              {updatedTimeText && (
                <span className="px-2 py-0.5 rounded-lg bg-[#1E8F4E]/15 border border-[#1E8F4E]/40 text-[11px] font-semibold text-[#1E8F4E] tabular-nums">
                  Updated {updatedTimeText}
                </span>
              )}
            </div>
            <h2 className="font-display-serif text-xl sm:text-2xl font-semibold text-[#141416] dark:text-[#F5F2EB] mt-1">
              {headline.category} Gold Rate
            </h2>
          </div>

          {/* Gram / Troy Ounce Toggle */}
          <div
            role="group"
            aria-label="Weight unit toggle"
            className="flex items-center p-1 rounded-xl bg-[#EFEAE0] dark:bg-[#0B0B0C]/80 border border-black/[0.08] dark:border-white/[0.08]"
          >
            <button
              type="button"
              onClick={() => onChangeUnit('gram')}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                unit === 'gram'
                  ? 'gold-gradient-bg text-[#0B0B0C] font-semibold'
                  : 'text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB]'
              }`}
            >
              Per Gram
            </button>
            <button
              type="button"
              onClick={() => onChangeUnit('ounce')}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                unit === 'ounce'
                  ? 'gold-gradient-bg text-[#0B0B0C] font-semibold'
                  : 'text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB]'
              }`}
            >
              Per Troy Oz
            </button>
          </div>
        </div>

        <div className="my-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-7">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span className="font-display-serif text-4xl sm:text-5xl font-bold gold-gradient-text tabular-nums tracking-tight">
                {formatUSD(animatedHeadline)}
              </span>
              <span className="text-sm text-[#5A564E] dark:text-[#9A968E] font-medium">
                / {unit === 'gram' ? 'gram' : 'troy oz'}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
              <span className="text-[#35322C] dark:text-[#D5CFC2] font-mono tabular-nums">
                {unit === 'gram'
                  ? `${formatUSD(gramToOunce(headline.pricePerGram))} / troy oz`
                  : `${formatUSD(headline.pricePerGram)} / gram`}
              </span>
              {previousHeadline && (
                <>
                  <span aria-hidden="true" className="text-black/20 dark:text-white/20">·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono tabular-nums font-medium ${
                      headlineChange.direction === 'up'
                        ? 'text-[#1E8F4E]'
                        : headlineChange.direction === 'down'
                        ? 'text-[#D64545]'
                        : 'text-[#5A564E] dark:text-[#9A968E]'
                    }`}
                  >
                    {headlineChange.direction === 'up' && (
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    )}
                    {headlineChange.direction === 'down' && (
                      <ArrowDownRight className="w-3.5 h-3.5" />
                    )}
                    {headlineChange.diff >= 0 ? '+' : ''}
                    {formatUSD(headlineChange.diff)} ({headlineChange.pct >= 0 ? '+' : ''}
                    {headlineChange.pct.toFixed(2)}%) vs prev
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Mini Sparkline */}
          {sparkData.length > 1 && (
            <div className="md:col-span-5 h-24 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sparkData} margin={{ top: 6, right: 4, left: 4, bottom: 2 }}>
                  <defs>
                    <linearGradient id="heroSparkGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={sparkStroke} stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#B8902F" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val) => [
                      formatUSD(Number(val ?? 0)),
                      unit === 'gram' ? '$/g' : '$/oz',
                    ]}
                    labelFormatter={(lbl) => formatFlyerDate(String(lbl))}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={sparkStroke}
                    strokeWidth={2}
                    fill="url(#heroSparkGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-black/[0.08] dark:border-white/[0.08]">
          {isAdmin && (
            <input
              ref={quickUploadRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onQuickUploadFile(file);
                e.target.value = '';
              }}
            />
          )}
          <button
            type="button"
            onClick={onOpenShare}
            className="min-h-[44px] px-4 py-2 rounded-xl gold-gradient-bg text-[#0B0B0C] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
          >
            <Share2 className="w-4 h-4" />
            Share Price Update
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => quickUploadRef.current?.click()}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#B8902F]/45 dark:border-[#F2D27A]/35 bg-white dark:bg-[#151517] hover:border-[#B8902F] dark:hover:border-[#F2D27A]/70 text-[#141416] dark:text-[#F5F2EB] font-medium text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ImagePlus className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A]" />
              Upload Flyer
            </button>
          )}
        </div>
      </section>

      {/* Side-by-Side Gram & Troy Ounce Converter Table/Cards */}
      <section className="luxury-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-display-serif text-lg sm:text-xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
              Daily Rates by Purity
            </h3>
            <p className="text-xs text-[#5A564E] dark:text-[#9A968E] mt-0.5">
              Side-by-side gram &amp; troy ounce USD rates ({unit === 'gram' ? 'gram primary' : 'troy ounce primary'})
            </p>
          </div>
          <span className="text-xs text-[#5A564E] dark:text-[#9A968E] font-mono tabular-nums">
            {sortedItems.length} categories
          </span>
        </div>

        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
          {sortedItems.map((item) => {
            const perOz = gramToOunce(item.pricePerGram);
            const prev = previousFlyer?.items.find((p) => p.category === item.category);
            const change = getPriceChange(
              getDisplayPrice(item.pricePerGram, unit),
              prev ? getDisplayPrice(prev.pricePerGram, unit) : undefined
            );

            return (
              <div
                key={item.category}
                className="py-3.5 first:pt-1 last:pb-1 grid grid-cols-12 items-center gap-3"
              >
                <div className="col-span-4 sm:col-span-3">
                  <div className="font-display-serif text-lg font-semibold text-[#141416] dark:text-[#F5F2EB]">
                    {item.category}
                  </div>
                  {prev && (
                    <div
                      className={`inline-flex items-center gap-0.5 text-[11px] font-mono tabular-nums ${
                        change.direction === 'up'
                          ? 'text-[#1E8F4E]'
                          : change.direction === 'down'
                          ? 'text-[#D64545]'
                          : 'text-[#5A564E] dark:text-[#9A968E]'
                      }`}
                    >
                      {change.direction === 'up' && <ArrowUpRight className="w-3 h-3" />}
                      {change.direction === 'down' && <ArrowDownRight className="w-3 h-3" />}
                      {change.pct >= 0 ? '+' : ''}
                      {change.pct.toFixed(2)}%
                    </div>
                  )}
                </div>

                <div
                  className={`col-span-4 sm:col-span-4 text-right ${
                    unit === 'gram'
                      ? 'text-[#966D15] dark:text-[#F2D27A]'
                      : 'text-[#35322C] dark:text-[#D5CFC2]'
                  }`}
                >
                  <div className="text-[11px] text-[#5A564E] dark:text-[#9A968E]">Per Gram</div>
                  <div className="font-mono tabular-nums text-sm sm:text-base font-semibold">
                    {formatUSD(item.pricePerGram)}
                  </div>
                </div>

                <div
                  className={`col-span-4 sm:col-span-5 text-right ${
                    unit === 'ounce'
                      ? 'text-[#966D15] dark:text-[#F2D27A]'
                      : 'text-[#35322C] dark:text-[#D5CFC2]'
                  }`}
                >
                  <div className="text-[11px] text-[#5A564E] dark:text-[#9A968E]">Per Troy Oz</div>
                  <div className="font-mono tabular-nums text-sm sm:text-base font-semibold">
                    {formatUSD(perOz)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Cards: Price Alerts, Bullion Reference & Fidelity Flyer Notes */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        <button
          type="button"
          onClick={onOpenAlerts}
          className="luxury-card p-5 text-left hover:border-[#B8902F]/50 dark:hover:border-[#F2D27A]/35 transition-colors flex items-center justify-between gap-3 min-h-[44px] cursor-pointer"
        >
          <div>
            <div className="text-sm font-semibold text-[#141416] dark:text-[#F5F2EB]">
              Price Alerts
            </div>
            <div className="text-xs text-[#5A564E] dark:text-[#9A968E] mt-0.5">
              {activeAlertsCount} active rule{activeAlertsCount === 1 ? '' : 's'} monitored on save
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#B8902F]/15 border border-[#B8902F]/30 dark:border-[#F2D27A]/25 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A]" />
          </div>
        </button>

        <div className="luxury-card p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-display-serif text-base font-semibold text-[#141416] dark:text-[#F5F2EB]">
              Bullion Reference
            </h3>
            <p className="text-xs text-[#5A564E] dark:text-[#9A968E] mt-1.5 leading-relaxed">
              All Fidelity Printers &amp; Refiners rates are displayed in USD with automatic conversion between grams and troy ounces.
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between text-xs text-[#5A564E] dark:text-[#9A968E]">
            <span>Currency · {latestFlyer.currency}</span>
            <span className="font-mono tabular-nums">1 oz t = 31.1035 g</span>
          </div>
        </div>
      </section>

      <section className="luxury-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display-serif text-base sm:text-lg font-semibold text-[#141416] dark:text-[#F5F2EB]">
            Fidelity Flyer Notes
          </h3>
          <span className="text-xs text-[#5A564E] dark:text-[#9A968E] font-mono tabular-nums">
            {formatFlyerDate(latestFlyer.date)} · {latestFlyer.currency}
          </span>
        </div>
        <p className="text-xs sm:text-sm text-[#5A564E] dark:text-[#9A968E] mt-2 leading-relaxed">
          {latestFlyer.notes ||
            'No additional remarks recorded on this flyer schedule.'}
        </p>
      </section>

      {/* Daily Calendar Sync Card */}
      <section className="luxury-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A]" />
            <h3 className="font-display-serif text-base font-semibold text-[#141416] dark:text-[#F5F2EB]">
              Daily Calendar Sync
            </h3>
          </div>
          <p className="text-xs text-[#5A564E] dark:text-[#9A968E]">
            Today ({formatFlyerDate(getZimbabweTodayDate())}) · {isFlyerFromToday(latestFlyer.date) ? "Today's update is live" : `Latest rate from ${formatFlyerDate(latestFlyer.date)}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="min-h-[44px] px-3.5 rounded-xl border border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#151517] hover:border-[#B8902F]/50 dark:hover:border-[#F2D27A]/40 text-xs font-medium text-[#141416] dark:text-[#F5F2EB] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-[#966D15] dark:text-[#F2D27A]" />
            Open Calendar
          </button>
          <a
            href={getGoogleCalendarDailySyncUrl(latestFlyer)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3.5 rounded-xl border border-[#B8902F]/45 dark:border-[#F2D27A]/35 bg-[#F7F4ED] dark:bg-[#0B0B0C]/70 hover:border-[#B8902F] dark:hover:border-[#F2D27A] text-xs font-medium text-[#141416] dark:text-[#F5F2EB] inline-flex items-center gap-1.5"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-[#966D15] dark:text-[#F2D27A]" />
            Google Calendar
          </a>
          <button
            type="button"
            onClick={() => downloadDailyCalendarIcs(latestFlyer)}
            className="min-h-[44px] px-3.5 rounded-xl border border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#151517] hover:border-[#B8902F]/50 text-xs font-medium text-[#141416] dark:text-[#F5F2EB] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#966D15] dark:text-[#F2D27A]" />
            .ics
          </button>
        </div>
      </section>

      {/* Bottom Display Mode Selector */}
      <section className="luxury-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-[#141416] dark:text-[#F5F2EB]">
            Display Mode
          </div>
          <div className="text-xs text-[#5A564E] dark:text-[#9A968E] mt-0.5">
            Switch between Light and Dark luxury finishes
          </div>
        </div>
        <div
          role="group"
          aria-label="Color theme mode"
          className="inline-flex items-center p-1 rounded-xl bg-[#EFEAE0] dark:bg-[#0B0B0C]/80 border border-black/[0.08] dark:border-white/[0.08]"
        >
          <button
            type="button"
            onClick={() => onSetTheme('light')}
            aria-pressed={theme === 'light'}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              theme === 'light'
                ? 'gold-gradient-bg text-[#0B0B0C] font-semibold'
                : 'text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB]'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Light
          </button>
          <button
            type="button"
            onClick={() => onSetTheme('dark')}
            aria-pressed={theme === 'dark'}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              theme === 'dark'
                ? 'gold-gradient-bg text-[#0B0B0C] font-semibold'
                : 'text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Dark
          </button>
        </div>
      </section>
    </div>
  );
};
