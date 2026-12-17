import React, { useMemo, useState } from 'react';
import { Calculator, Check, Copy, ImagePlus, Share2 } from 'lucide-react';
import { useCountUp } from '../hooks/useCountUp';
import {
  convertQuantityToGrams,
  formatFlyerDate,
  formatUSD,
  gramToOunce,
  sortCategoriesByPurity,
  TROY_OZ_IN_GRAMS,
} from '../lib/gold';
import { AppTab, CalculatorUnit, GoldFlyerRecord } from '../types/gold';

interface CalculatorViewProps {
  latestFlyer: GoldFlyerRecord | undefined;
  onNavigate: (tab: AppTab) => void;
  isAdmin: boolean;
}

const UNITS: Array<{ id: CalculatorUnit; label: string; short: string }> = [
  { id: 'gram', label: 'Grams (g)', short: 'g' },
  { id: 'kilogram', label: 'Kilograms (kg)', short: 'kg' },
  { id: 'ounce', label: 'Troy Ounces (oz t)', short: 'oz t' },
];

export const CalculatorView: React.FC<CalculatorViewProps> = ({
  latestFlyer,
  onNavigate,
  isAdmin,
}) => {
  const sortedItems = useMemo(
    () => (latestFlyer ? sortCategoriesByPurity(latestFlyer.items) : []),
    [latestFlyer]
  );

  const [quantityStr, setQuantityStr] = useState<string>('10');
  const [unit, setUnit] = useState<CalculatorUnit>('gram');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    sortedItems[0]?.category || ''
  );
  const [deductionStr, setDeductionStr] = useState<string>('0');
  const [copied, setCopied] = useState<boolean>(false);

  const activeItem =
    sortedItems.find((i) => i.category === selectedCategory) ?? sortedItems[0];

  const quantity = Math.max(0, parseFloat(quantityStr) || 0);
  const deductionPct = Math.min(100, Math.max(0, parseFloat(deductionStr) || 0));

  const totalGrams = convertQuantityToGrams(quantity, unit);
  const totalOunces = totalGrams / TROY_OZ_IN_GRAMS;

  const ratePerGram = activeItem?.pricePerGram ?? 0;
  const ratePerOunce = gramToOunce(ratePerGram);

  const grossValue = totalGrams * ratePerGram;
  const deductionAmount = grossValue * (deductionPct / 100);
  const netPayout = grossValue - deductionAmount;

  const animatedGross = useCountUp(grossValue, 300);
  const animatedNet = useCountUp(netPayout, 300);

  if (!latestFlyer || !activeItem) {
    return (
      <div className="animate-screen-enter">
        <div className="luxury-card p-8 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[#B8902F]/15 border border-[#B8902F]/35 dark:border-[#F2D27A]/30 flex items-center justify-center">
            <Calculator className="w-6 h-6 text-[#966D15] dark:text-[#F2D27A]" />
          </div>
          <h2 className="font-display-serif text-xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
            Calculator Needs a Saved Flyer
          </h2>
          <p className="text-sm text-[#5A564E] dark:text-[#9A968E] mt-2 mb-5">
            {isAdmin
              ? 'Scan or enter a Fidelity daily gold flyer first so the calculator can apply the latest purity rates.'
              : 'No daily gold rates are loaded right now. Return to Home to load the demo schedule or wait for an admin update.'}
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl gold-gradient-bg text-[#0B0B0C] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              Upload Flyer
            </button>
          )}
        </div>
      </div>
    );
  }

  const buildShareText = () => {
    const unitLabel = UNITS.find((u) => u.id === unit)?.short ?? 'g';
    const lines = [
      `Gold Desk by Mining Zimbabwe · Valuation`,
      `Flyer Date: ${formatFlyerDate(latestFlyer.date)}`,
      `Weight: ${quantity} ${unitLabel} (${activeItem.category})`,
      `Rate Used: ${formatUSD(ratePerGram)}/g (${formatUSD(ratePerOunce)}/oz t)`,
      `Gross Value: ${formatUSD(grossValue)}`,
    ];
    if (deductionPct > 0) {
      lines.push(`Deduction (${deductionPct}%): -${formatUSD(deductionAmount)}`);
      lines.push(`Net Payout: ${formatUSD(netPayout)}`);
    }
    lines.push('Source: Fidelity Printers & Refiners reference rates.');
    return lines.join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleShare = async () => {
    const text = buildShareText();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Gold Desk Valuation · Mining Zimbabwe',
          text,
        });
        return;
      } catch {
        // User canceled or unsupported
      }
    }
    await handleCopy();
  };

  return (
    <div className="animate-screen-enter space-y-6">
      <div>
        <h2 className="font-display-serif text-2xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
          Gold Payout Calculator
        </h2>
        <p className="text-xs sm:text-sm text-[#5A564E] dark:text-[#9A968E] mt-0.5">
          Using rates from {formatFlyerDate(latestFlyer.date)} Fidelity schedule.
        </p>
      </div>

      <div className="space-y-5">
        {/* Valuation Output Card — always displayed at the top above Weight / Quantity */}
        <section className="luxury-card-gold p-5 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="text-xs text-[#5A564E] dark:text-[#9A968E]">
              Estimated Gross Value ({activeItem.category})
            </div>
            <div className="font-display-serif text-4xl sm:text-5xl font-bold gold-gradient-text tabular-nums mt-2 tracking-tight">
              {formatUSD(animatedGross)}
            </div>

            {deductionPct > 0 && (
              <div className="mt-5 p-4 rounded-2xl bg-[#F7F4ED]/90 dark:bg-[#0B0B0C]/70 border border-[#B8902F]/30 dark:border-[#F2D27A]/25 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#5A564E] dark:text-[#9A968E]">
                  <span>Refining / Mining Deduction ({deductionPct}%)</span>
                  <span className="font-mono tabular-nums text-[#D64545]">
                    -{formatUSD(deductionAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
                  <span className="text-sm font-semibold text-[#141416] dark:text-[#F5F2EB]">
                    Net Payout
                  </span>
                  <span className="font-display-serif text-2xl font-bold text-[#1E8F4E] tabular-nums">
                    {formatUSD(animatedNet)}
                  </span>
                </div>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs sm:text-sm border-t border-black/[0.08] dark:border-white/[0.08] pt-4">
              <div className="flex sm:flex-col items-center sm:items-start justify-between gap-1">
                <span className="text-[#5A564E] dark:text-[#9A968E]">Rate per gram</span>
                <span className="font-mono tabular-nums text-[#141416] dark:text-[#F5F2EB] font-semibold">
                  {formatUSD(ratePerGram)} / g
                </span>
              </div>
              <div className="flex sm:flex-col items-center sm:items-start justify-between gap-1">
                <span className="text-[#5A564E] dark:text-[#9A968E]">Rate per troy ounce</span>
                <span className="font-mono tabular-nums text-[#141416] dark:text-[#F5F2EB] font-semibold">
                  {formatUSD(ratePerOunce)} / oz t
                </span>
              </div>
              <div className="flex sm:flex-col items-center sm:items-start justify-between gap-1">
                <span className="text-[#5A564E] dark:text-[#9A968E]">Equivalent weight</span>
                <span className="font-mono tabular-nums text-[#35322C] dark:text-[#D5CFC2] font-semibold">
                  {totalGrams.toFixed(2)} g · {totalOunces.toFixed(4)} oz t
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-5 mt-5 border-t border-black/[0.08] dark:border-white/[0.08]">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-white dark:bg-[#151517] hover:border-[#B8902F]/60 dark:hover:border-[#F2D27A]/40 text-xs sm:text-sm font-medium text-[#141416] dark:text-[#F5F2EB] flex items-center justify-center gap-2 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#1E8F4E]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A]" />
                  Copy Result
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[44px] px-4 rounded-xl gold-gradient-bg text-[#0B0B0C] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Share Result
            </button>
          </div>
        </section>

        {/* Inputs Card — below Valuation Output Card */}
        <section className="luxury-card p-5 sm:p-6 space-y-5">
          <div>
            <label className="block text-xs text-[#5A564E] dark:text-[#9A968E] mb-1.5">
              Weight / Quantity
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={quantityStr}
              onChange={(e) => setQuantityStr(e.target.value)}
              placeholder="0.00"
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#F7F4ED] dark:bg-[#0B0B0C] border border-black/[0.12] dark:border-white/[0.12] focus:border-[#B8902F] dark:focus:border-[#F2D27A] outline-none text-lg font-mono tabular-nums text-[#141416] dark:text-[#F5F2EB]"
            />
          </div>

          <div>
            <span className="block text-xs text-[#5A564E] dark:text-[#9A968E] mb-1.5">
              Weight Unit
            </span>
            <div className="grid grid-cols-3 gap-2">
              {UNITS.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setUnit(u.id)}
                  className={`min-h-[44px] px-2.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    unit === u.id
                      ? 'gold-gradient-bg text-[#0B0B0C] border-transparent font-semibold'
                      : 'bg-[#F7F4ED] dark:bg-[#0B0B0C] border-black/[0.1] dark:border-white/[0.1] text-[#35322C] dark:text-[#D5CFC2] hover:border-[#B8902F]/50 dark:hover:border-[#F2D27A]/40'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs text-[#5A564E] dark:text-[#9A968E] mb-1.5">
              Purity Category (Latest Flyer)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {sortedItems.map((item) => (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => setSelectedCategory(item.category)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                    activeItem.category === item.category
                      ? 'bg-[#B8902F]/15 dark:bg-[#B8902F]/20 border-[#B8902F] dark:border-[#F2D27A]/60 text-[#8F6714] dark:text-[#F2D27A]'
                      : 'bg-[#F7F4ED] dark:bg-[#0B0B0C] border-black/[0.1] dark:border-white/[0.1] text-[#35322C] dark:text-[#D5CFC2] hover:border-black/25 dark:hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-semibold">{item.category}</div>
                  <div className="text-[11px] font-mono tabular-nums opacity-85">
                    {formatUSD(item.pricePerGram)}/g
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#5A564E] dark:text-[#9A968E] mb-1.5">
              Mining / Refining Deduction % (Optional)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="0.1"
              value={deductionStr}
              onChange={(e) => setDeductionStr(e.target.value)}
              placeholder="0"
              className="w-full min-h-[44px] px-4 rounded-xl bg-[#F7F4ED] dark:bg-[#0B0B0C] border border-black/[0.12] dark:border-white/[0.12] focus:border-[#B8902F] dark:focus:border-[#F2D27A] outline-none text-sm font-mono tabular-nums text-[#141416] dark:text-[#F5F2EB]"
            />
          </div>
        </section>
      </div>

      <p className="text-[11px] text-[#5A564E] dark:text-[#9A968E] text-center px-4">
        Prices are extracted from Fidelity flyers for information only. Always verify against the official flyer.
      </p>
    </div>
  );
};
