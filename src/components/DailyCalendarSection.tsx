import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
} from 'lucide-react';
import {
  downloadDailyCalendarIcs,
  getGoogleCalendarDailySyncUrl,
} from '../lib/calendarSync';
import {
  formatFlyerDate,
  formatUSD,
  getDisplayPrice,
  getHeadlineItem,
  getZimbabweTodayDate,
  sortCategoriesByPurity,
} from '../lib/gold';
import { GoldFlyerRecord, WeightUnit } from '../types/gold';

interface DailyCalendarSectionProps {
  flyers: GoldFlyerRecord[];
  unit: WeightUnit;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const DailyCalendarSection: React.FC<DailyCalendarSectionProps> = ({
  flyers,
  unit,
}) => {
  const todayIso = getZimbabweTodayDate();
  const latestFlyer = flyers[0];
  const initialDate = latestFlyer?.date || todayIso;

  const [selectedDate, setSelectedDate] = useState<string>(initialDate);
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = initialDate.split('-').map(Number);
    return {
      year: Number.isFinite(y) ? y : Number(todayIso.slice(0, 4)),
      month: Number.isFinite(m) ? m - 1 : Number(todayIso.slice(5, 7)) - 1,
    };
  });

  const flyerByDate = useMemo(() => {
    const map = new Map<string, GoldFlyerRecord>();
    for (const f of flyers) {
      map.set(f.date, f);
    }
    return map;
  }, [flyers]);

  const monthLabel = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(viewMonth.year, viewMonth.month, 1));
  }, [viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewMonth.year, viewMonth.month, 1);
    const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    // Convert Sun(0)..Sat(6) to Mon(0)..Sun(6)
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{
      dateIso: string | null;
      dayNum: number | null;
    }> = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateIso: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(viewMonth.month + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      cells.push({
        dateIso: `${viewMonth.year}-${mStr}-${dStr}`,
        dayNum: d,
      });
    }
    return cells;
  }, [viewMonth]);

  const activeFlyer = flyerByDate.get(selectedDate);
  const googleCalendarUrl = useMemo(
    () => getGoogleCalendarDailySyncUrl(latestFlyer),
    [latestFlyer]
  );

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const jumpToToday = () => {
    const [y, m] = todayIso.split('-').map(Number);
    setViewMonth({ year: y, month: m - 1 });
    setSelectedDate(todayIso);
  };

  return (
    <section className="luxury-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A]" />
            <h3 className="font-display-serif text-lg sm:text-xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
              Daily Calendar Sync
            </h3>
          </div>
          <p className="text-xs text-[#5A564E] dark:text-[#9A968E] mt-0.5">
            Synced daily to Zimbabwe calendar ({formatFlyerDate(todayIso)}). Tap any day to inspect its Fidelity rates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={googleCalendarUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3.5 rounded-xl border border-[#B8902F]/45 dark:border-[#F2D27A]/35 bg-[#F7F4ED] dark:bg-[#0B0B0C]/70 hover:border-[#B8902F] dark:hover:border-[#F2D27A] text-[#141416] dark:text-[#F5F2EB] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-[#966D15] dark:text-[#F2D27A]" />
            Google Calendar Daily Sync
          </a>

          <button
            type="button"
            onClick={() => downloadDailyCalendarIcs(latestFlyer)}
            className="min-h-[44px] px-3.5 rounded-xl border border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#151517] hover:border-[#B8902F]/50 dark:hover:border-[#F2D27A]/40 text-[#141416] dark:text-[#F5F2EB] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#966D15] dark:text-[#F2D27A]" />
            Save .ics
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Month Grid */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="font-display-serif text-base font-semibold text-[#141416] dark:text-[#F5F2EB]">
              {monthLabel}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={jumpToToday}
                className="min-h-[44px] px-3 rounded-xl border border-black/[0.1] dark:border-white/[0.1] text-xs font-medium text-[#966D15] dark:text-[#F2D27A] hover:border-[#B8902F] cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="min-h-[44px] min-w-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.1] flex items-center justify-center text-[#35322C] dark:text-[#D5CFC2] hover:border-[#B8902F] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="min-h-[44px] min-w-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.1] flex items-center justify-center text-[#35322C] dark:text-[#D5CFC2] hover:border-[#B8902F] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#5A564E] dark:text-[#9A968E]">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.dateIso || cell.dayNum === null) {
                return <div key={`empty-${idx}`} className="h-14 rounded-xl" />;
              }
              const record = flyerByDate.get(cell.dateIso);
              const headline = getHeadlineItem(record);
              const isToday = cell.dateIso === todayIso;
              const isSelected = cell.dateIso === selectedDate;

              return (
                <button
                  key={cell.dateIso}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateIso!)}
                  className={`h-14 p-1 rounded-xl border flex flex-col items-center justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'gold-gradient-bg text-[#0B0B0C] border-transparent font-semibold'
                      : isToday
                      ? 'bg-[#B8902F]/15 dark:bg-[#B8902F]/20 border-[#B8902F] dark:border-[#F2D27A] text-[#141416] dark:text-[#F5F2EB]'
                      : record
                      ? 'bg-[#F7F4ED] dark:bg-[#0B0B0C]/70 border-black/[0.08] dark:border-white/[0.1] text-[#141416] dark:text-[#F5F2EB] hover:border-[#B8902F]/60'
                      : 'bg-transparent border-black/[0.05] dark:border-white/[0.04] text-[#5A564E] dark:text-[#9A968E] hover:border-black/[0.15] dark:hover:border-white/[0.15]'
                  }`}
                >
                  <span className="text-[11px] font-mono tabular-nums leading-none mt-0.5">
                    {cell.dayNum}
                  </span>
                  {headline ? (
                    <span
                      className={`text-[10px] font-mono tabular-nums leading-none mb-0.5 truncate max-w-full ${
                        isSelected
                          ? 'text-[#0B0B0C] font-semibold'
                          : 'text-[#966D15] dark:text-[#F2D27A]'
                      }`}
                    >
                      ${getDisplayPrice(headline.pricePerGram, unit).toFixed(0)}
                    </span>
                  ) : (
                    <span className="text-[9px] opacity-40 leading-none mb-0.5">—</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Calendar Date Details */}
        <div className="lg:col-span-5 p-4 rounded-2xl bg-[#F7F4ED] dark:bg-[#0B0B0C]/70 border border-black/[0.08] dark:border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] text-[#5A564E] dark:text-[#9A968E]">
                {selectedDate === todayIso ? 'Today · Zimbabwe Time' : 'Selected Date'}
              </div>
              <div className="font-display-serif text-base font-semibold text-[#141416] dark:text-[#F5F2EB]">
                {formatFlyerDate(selectedDate)}
              </div>
            </div>
            {activeFlyer && (
              <span className="px-2.5 py-1 rounded-lg bg-[#1E8F4E]/15 text-[#1E8F4E] text-[11px] font-semibold capitalize">
                {activeFlyer.source}
              </span>
            )}
          </div>

          {activeFlyer ? (
            <>
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                {sortCategoriesByPurity(activeFlyer.items).map((item) => (
                  <div
                    key={item.category}
                    className="py-2 flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-[#141416] dark:text-[#F5F2EB]">
                      {item.category}
                    </span>
                    <span className="font-mono tabular-nums text-[#966D15] dark:text-[#F2D27A] font-semibold">
                      {formatUSD(getDisplayPrice(item.pricePerGram, unit))} /{' '}
                      {unit === 'gram' ? 'g' : 'oz t'}
                    </span>
                  </div>
                ))}
              </div>
              {activeFlyer.notes && (
                <p className="text-[11px] text-[#5A564E] dark:text-[#9A968E] leading-relaxed pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
                  {activeFlyer.notes}
                </p>
              )}
            </>
          ) : (
            <p className="text-xs text-[#5A564E] dark:text-[#9A968E] py-4 leading-relaxed">
              No Fidelity price flyer recorded for {formatFlyerDate(selectedDate)}. Select any highlighted date on the calendar to view its published rates.
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
