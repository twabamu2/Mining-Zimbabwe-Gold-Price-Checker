import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ImagePlus,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  formatFlyerDate,
  formatUSD,
  getZimbabweTodayDate,
  gramToOunce,
} from '../lib/gold';
import { preprocessFlyerImage } from '../lib/imagePreprocess';
import { GoldFlyerRecord, GoldPriceItem, ScanFlyerResponse } from '../types/gold';

interface ScanViewProps {
  onSaveFlyer: (record: GoldFlyerRecord) => void;
  onDoneNavigateHome: () => void;
  initialFile?: File | null;
  onConsumeInitialFile?: () => void;
  isAdmin: boolean;
  getIdToken: () => Promise<string | null>;
}

type ScanStage = 'idle' | 'scanning' | 'review' | 'error' | 'saved';

export const ScanView: React.FC<ScanViewProps> = ({
  onSaveFlyer,
  onDoneNavigateHome,
  initialFile,
  onConsumeInitialFile,
  isAdmin,
  getIdToken,
}) => {
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<ScanStage>('idle');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [autoUpdateEnabled, setAutoUpdateEnabled] = useState<boolean>(true);
  const [autoSavedNotice, setAutoSavedNotice] = useState<string | null>(null);

  // Editable review state
  const [date, setDate] = useState<string>(getZimbabweTodayDate());
  const [currency, setCurrency] = useState<string>('USD');
  const [items, setItems] = useState<GoldPriceItem[]>([]);
  const [notes, setNotes] = useState<string>('');

  const processFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setErrorMsg('Please select an image file (JPG, PNG, or WebP).');
        setStage('error');
        return;
      }

      setStage('scanning');
      setErrorMsg('');
      setAutoSavedNotice(null);

      try {
        const prepared = await preprocessFlyerImage(file);
        setPreviewUrl(prepared.dataUrl);

        const idToken = await getIdToken();
        const res = await fetch('/api/scan-flyer', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
          },
          body: JSON.stringify({
            imageBase64: prepared.dataUrl,
            mimeType: prepared.mimeType,
          }),
        });

        const payload = (await res.json()) as ScanFlyerResponse & { error?: string };

        if (!res.ok) {
          setErrorMsg(
            payload.error ||
              'Unable to extract gold prices from this image. Please try a clearer photo.'
          );
          setStage('error');
          return;
        }

        const extractedDate = payload.date || getZimbabweTodayDate();
        const extractedCurrency = payload.currency || 'USD';
        const extractedItems = payload.items.map((item) => ({
          category: item.category,
          pricePerGram: item.pricePerGram,
          lowConfidence: Boolean(item.lowConfidence),
        }));
        const extractedNotes = payload.notes || '';

        setDate(extractedDate);
        setCurrency(extractedCurrency);
        setItems(extractedItems);
        setNotes(extractedNotes);

        const cleanedForSave = extractedItems
          .filter((i) => i.category.trim().length > 0 && i.pricePerGram > 0)
          .map((i) => ({
            category: i.category.trim(),
            pricePerGram: Number(i.pricePerGram.toFixed(2)),
          }));

        if (autoUpdateEnabled && cleanedForSave.length > 0) {
          onSaveFlyer({
            date: extractedDate,
            currency: extractedCurrency,
            items: cleanedForSave,
            notes: extractedNotes,
            source: 'scanned',
            updatedAt: new Date().toISOString(),
          });
          setAutoSavedNotice(
            `Prices automatically updated for ${formatFlyerDate(extractedDate)}.`
          );
        }

        setStage('review');
      } catch {
        setErrorMsg(
          'Network issue while contacting the scanner service. Please check your connection and try again.'
        );
        setStage('error');
      }
    },
    [getIdToken, autoUpdateEnabled, onSaveFlyer]
  );

  useEffect(() => {
    if (initialFile) {
      processFile(initialFile);
      onConsumeInitialFile?.();
    }
  }, [initialFile, onConsumeInitialFile, processFile]);

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (stage === 'scanning' || !isAdmin) return;
      const pastedItems = e.clipboardData?.items;
      if (!pastedItems) return;
      for (let i = 0; i < pastedItems.length; i++) {
        const item = pastedItems[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            processFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isAdmin, processFile, stage]);

  const startManualEntry = () => {
    setPreviewUrl(null);
    setAutoSavedNotice(null);
    setDate(getZimbabweTodayDate());
    setCurrency('USD');
    setItems([
      { category: '24K', pricePerGram: 86.5, lowConfidence: false },
      { category: '22K', pricePerGram: 79.23, lowConfidence: false },
      { category: '21K', pricePerGram: 75.69, lowConfidence: false },
      { category: '18K', pricePerGram: 64.88, lowConfidence: false },
    ]);
    setNotes('Entered manually from official Fidelity flyer.');
    setStage('review');
  };

  const handleItemChange = (
    index: number,
    field: 'category' | 'pricePerGram',
    value: string
  ) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        if (field === 'category') {
          return { ...item, category: value, lowConfidence: false };
        }
        const parsed = parseFloat(value);
        return {
          ...item,
          pricePerGram: Number.isFinite(parsed) ? parsed : 0,
          lowConfidence: false,
        };
      })
    );
  };

  const addRow = () => {
    setItems((prev) => [
      ...prev,
      { category: '', pricePerGram: 0, lowConfidence: false },
    ]);
  };

  const removeRow = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = items
      .filter((i) => i.category.trim().length > 0 && i.pricePerGram > 0)
      .map((i) => ({
        category: i.category.trim(),
        pricePerGram: Number(i.pricePerGram.toFixed(2)),
      }));

    if (cleaned.length === 0) {
      setErrorMsg('Please keep at least one valid purity category with a positive price.');
      return;
    }

    onSaveFlyer({
      date,
      currency: currency.trim() || 'USD',
      items: cleaned,
      notes: notes.trim(),
      source: previewUrl ? 'scanned' : 'manual',
      updatedAt: new Date().toISOString(),
    });
    setStage('saved');
  };

  const resetScanner = () => {
    setStage('idle');
    setPreviewUrl(null);
    setErrorMsg('');
    setAutoSavedNotice(null);
  };

  if (!isAdmin) {
    return (
      <div className="animate-screen-enter">
        <div className="luxury-card p-8 text-center max-w-md mx-auto">
          <h2 className="font-display-serif text-xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
            Admin Access Required
          </h2>
          <p className="text-sm text-[#5A564E] dark:text-[#9A968E] mt-2">
            Only verified Admin accounts can scan or upload Fidelity flyers.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-screen-enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display-serif text-2xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
            Fidelity Flyer Scanner
          </h2>
          <p className="text-xs sm:text-sm text-[#5A564E] dark:text-[#9A968E] mt-1">
            Upload, drop, or paste a Fidelity flyer image — prices enhance and update automatically.
          </p>
        </div>
        {stage !== 'idle' && (
          <button
            type="button"
            onClick={resetScanner}
            className="min-h-[44px] px-4 rounded-xl border border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#151517] text-xs font-medium text-[#141416] dark:text-[#F5F2EB] hover:border-[#B8902F]/50 dark:hover:border-[#F2D27A]/40 flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#966D15] dark:text-[#F2D27A]" />
            New Scan
          </button>
        )}
      </div>

      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          processFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {stage === 'idle' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              processFile(e.dataTransfer.files?.[0]);
            }}
            className={`lg:col-span-7 luxury-card-gold p-6 sm:p-8 flex flex-col justify-between transition-colors ${
              isDragging ? 'border-[#B8902F] dark:border-[#F2D27A] bg-[#B8902F]/15' : ''
            }`}
          >
            <div>
              <h3 className="font-display-serif text-xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
                Upload Flyer Image
              </h3>
              <p className="text-sm text-[#5A564E] dark:text-[#9A968E] mt-2 leading-relaxed">
                Images are automatically deskewed, contrast-enhanced for fine digits, and synced across Home, Converter, Calculator, and History.
              </p>
            </div>

            <div className="mt-6">
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="w-full min-h-[52px] px-5 py-3.5 rounded-xl gold-gradient-bg text-[#0B0B0C] font-semibold text-sm flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <ImagePlus className="w-5 h-5" />
                Upload Flyer Image
              </button>
            </div>

            <div className="mt-5 pt-4 border-t border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2.5 text-xs text-[#35322C] dark:text-[#D5CFC2] cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={autoUpdateEnabled}
                  onChange={(e) => setAutoUpdateEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#B8902F] rounded cursor-pointer"
                />
                <span>Auto-update desk prices on upload</span>
              </label>

              <button
                type="button"
                onClick={startManualEntry}
                className="min-h-[44px] px-3 text-xs font-medium text-[#966D15] dark:text-[#F2D27A] hover:underline cursor-pointer"
              >
                Enter Flyer Manually
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 luxury-card p-6 space-y-4">
            <h3 className="font-display-serif text-lg font-semibold text-[#141416] dark:text-[#F5F2EB]">
              High-Clarity Scan Tips
            </h3>
            <ul className="space-y-3 text-xs sm:text-sm text-[#35322C] dark:text-[#D5CFC2]">
              <li className="pb-3 border-b border-black/[0.06] dark:border-white/[0.06]">
                <span className="font-semibold text-[#966D15] dark:text-[#F2D27A]">01. Auto-enhanced OCR</span> — Photos are upscaled and sharpened automatically before reading.
              </li>
              <li className="pb-3 border-b border-black/[0.06] dark:border-white/[0.06]">
                <span className="font-semibold text-[#966D15] dark:text-[#F2D27A]">02. Instant update</span> — Confirmed flyer rates publish directly to your Gold Desk.
              </li>
              <li>
                <span className="font-semibold text-[#966D15] dark:text-[#F2D27A]">03. Drag or paste</span> — Drop an image file or press Ctrl+V anywhere on this screen.
              </li>
            </ul>
          </div>
        </div>
      )}

      {stage === 'scanning' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 luxury-card p-4 overflow-hidden">
            <div className="relative rounded-2xl overflow-hidden bg-black h-[380px] flex items-center justify-center">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Scanning Fidelity gold price flyer"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain opacity-85"
                />
              )}
              <div
                aria-hidden="true"
                className="animate-scan-sweep absolute left-0 right-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#F2D27A] to-transparent shadow-[0_0_20px_4px_rgba(242,210,122,0.65)]"
              />
            </div>
          </div>

          <div className="lg:col-span-7 luxury-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display-serif text-lg font-semibold text-[#966D15] dark:text-[#F2D27A]">
                Enhancing &amp; Reading Flyer…
              </h3>
              <span className="text-xs text-[#5A564E] dark:text-[#9A968E]">Gemini Vision</span>
            </div>
            <p className="text-xs text-[#5A564E] dark:text-[#9A968E]">
              Sharpening image contrast, extracting Zimbabwe DD/MM/YYYY date, purity rows, and USD rates.
            </p>
            <div className="space-y-3 pt-2" aria-busy="true">
              <div className="h-10 rounded-xl bg-black/[0.06] dark:bg-white/[0.06] animate-pulse" />
              <div className="h-14 rounded-xl bg-black/[0.06] dark:bg-white/[0.06] animate-pulse" />
              <div className="h-14 rounded-xl bg-black/[0.05] dark:bg-white/[0.05] animate-pulse" />
              <div className="h-14 rounded-xl bg-black/[0.05] dark:bg-white/[0.05] animate-pulse" />
              <div className="h-20 rounded-xl bg-black/[0.04] dark:bg-white/[0.04] animate-pulse" />
            </div>
          </div>
        </div>
      )}

      {stage === 'error' && (
        <div className="luxury-card p-6 sm:p-8 max-w-2xl mx-auto text-center space-y-4 border-[#D64545]/40">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#D64545]/15 border border-[#D64545]/40 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-[#D64545]" />
          </div>
          <h3 className="font-display-serif text-xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
            Could Not Read Flyer Clearly
          </h3>
          <p className="text-sm text-[#35322C] dark:text-[#D5CFC2] leading-relaxed">{errorMsg}</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl gold-gradient-bg text-[#0B0B0C] font-semibold text-sm cursor-pointer"
            >
              Try Another Image
            </button>
            <button
              type="button"
              onClick={startManualEntry}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-white dark:bg-[#151517] text-[#141416] dark:text-[#F5F2EB] font-medium text-sm cursor-pointer"
            >
              Enter Prices Manually
            </button>
          </div>
        </div>
      )}

      {stage === 'review' && (
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {previewUrl && (
            <div className="lg:col-span-4 luxury-card p-4 self-start">
              <p className="text-xs text-[#5A564E] dark:text-[#9A968E] mb-2">
                Enhanced Flyer Reference
              </p>
              <img
                src={previewUrl}
                alt="Uploaded Fidelity flyer preview"
                referrerPolicy="no-referrer"
                className="w-full max-h-[420px] object-contain rounded-xl bg-black"
              />
            </div>
          )}

          <div
            className={`${
              previewUrl ? 'lg:col-span-8' : 'lg:col-span-12'
            } luxury-card p-5 sm:p-6 space-y-5`}
          >
            {autoSavedNotice && (
              <div className="p-4 rounded-2xl bg-[#1E8F4E]/15 border border-[#1E8F4E]/45 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#141416] dark:text-[#F5F2EB]">
                  <Check className="w-4 h-4 text-[#1E8F4E] shrink-0" />
                  <span>{autoSavedNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={onDoneNavigateHome}
                  className="min-h-[44px] px-4 rounded-xl gold-gradient-bg text-[#0B0B0C] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  View Updated Desk
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display-serif text-xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
                  {autoSavedNotice
                    ? 'Extracted Prices (Live & Editable)'
                    : 'Review & Confirm Extracted Prices'}
                </h3>
                <p className="text-xs text-[#5A564E] dark:text-[#9A968E] mt-0.5">
                  {autoSavedNotice
                    ? 'Your Gold Desk is updated. Adjust any digit below if needed and save edits.'
                    : 'Verify every figure before saving to your Gold Desk ledger.'}
                </p>
              </div>
              {items.some((i) => i.lowConfidence) && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#966D15] dark:text-[#F2D27A]">
                  <AlertTriangle className="w-4 h-4" />
                  Low-confidence values flagged below
                </span>
              )}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#D64545]/15 border border-[#D64545]/40 text-xs text-[#141416] dark:text-[#F5F2EB]">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs text-[#5A564E] dark:text-[#9A968E] block mb-1.5">
                  Flyer Date
                </span>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F4ED] dark:bg-[#0B0B0C] border border-black/[0.12] dark:border-white/[0.12] focus:border-[#B8902F] dark:focus:border-[#F2D27A] outline-none text-sm text-[#141416] dark:text-[#F5F2EB] font-mono"
                />
              </label>

              <label className="block">
                <span className="text-xs text-[#5A564E] dark:text-[#9A968E] block mb-1.5">
                  Currency
                </span>
                <input
                  type="text"
                  required
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F4ED] dark:bg-[#0B0B0C] border border-black/[0.12] dark:border-white/[0.12] focus:border-[#B8902F] dark:focus:border-[#F2D27A] outline-none text-sm text-[#141416] dark:text-[#F5F2EB]"
                />
              </label>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#35322C] dark:text-[#D5CFC2]">
                  Purity Categories &amp; Per-Gram Rates
                </span>
                <button
                  type="button"
                  onClick={addRow}
                  className="min-h-[44px] px-3 rounded-xl border border-black/[0.12] dark:border-white/[0.12] hover:border-[#B8902F] dark:hover:border-[#F2D27A]/50 text-xs font-medium text-[#966D15] dark:text-[#F2D27A] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Row
                </button>
              </div>

              <div className="space-y-2.5">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-2xl border ${
                      item.lowConfidence
                        ? 'bg-[#B8902F]/10 border-[#B8902F] dark:border-[#F2D27A]/50'
                        : 'bg-[#F7F4ED]/80 dark:bg-[#0B0B0C]/60 border-black/[0.08] dark:border-white/[0.08]'
                    }`}
                  >
                    {item.lowConfidence && (
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#966D15] dark:text-[#F2D27A] mb-2">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Low confidence — please verify against the flyer
                      </div>
                    )}
                    <div className="grid grid-cols-12 gap-2.5 items-center">
                      <div className="col-span-5 sm:col-span-4">
                        <input
                          type="text"
                          placeholder="e.g. 24K"
                          value={item.category}
                          onChange={(e) => handleItemChange(idx, 'category', e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#151517] border border-black/[0.1] dark:border-white/[0.1] focus:border-[#B8902F] dark:focus:border-[#F2D27A] outline-none text-sm text-[#141416] dark:text-[#F5F2EB]"
                        />
                      </div>
                      <div className="col-span-5 sm:col-span-4">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="USD / g"
                          value={item.pricePerGram || ''}
                          onChange={(e) =>
                            handleItemChange(idx, 'pricePerGram', e.target.value)
                          }
                          className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#151517] border border-black/[0.1] dark:border-white/[0.1] focus:border-[#B8902F] dark:focus:border-[#F2D27A] outline-none text-sm font-mono tabular-nums text-[#141416] dark:text-[#F5F2EB]"
                        />
                      </div>
                      <div className="hidden sm:block sm:col-span-3 text-right">
                        <div className="text-[10px] text-[#5A564E] dark:text-[#9A968E]">
                          Troy Oz
                        </div>
                        <div className="text-xs font-mono tabular-nums text-[#35322C] dark:text-[#D5CFC2]">
                          {formatUSD(gramToOunce(item.pricePerGram))}
                        </div>
                      </div>
                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeRow(idx)}
                          aria-label="Remove category row"
                          className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#5A564E] dark:text-[#9A968E] hover:text-[#D64545] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="text-xs text-[#5A564E] dark:text-[#9A968E] block mb-1.5">
                Flyer Notes
              </span>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any remarks or terms printed on the flyer..."
                className="w-full p-3.5 rounded-xl bg-[#F7F4ED] dark:bg-[#0B0B0C] border border-black/[0.12] dark:border-white/[0.12] focus:border-[#B8902F] dark:focus:border-[#F2D27A] outline-none text-sm text-[#141416] dark:text-[#F5F2EB]"
              />
            </label>

            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <button
                type="submit"
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl gold-gradient-bg text-[#0B0B0C] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                {autoSavedNotice ? 'Save Edited Adjustments' : 'Save Confirmed Flyer'}
              </button>
              <button
                type="button"
                onClick={resetScanner}
                className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl border border-black/[0.12] dark:border-white/[0.12] text-sm text-[#35322C] dark:text-[#D5CFC2] hover:text-[#141416] dark:hover:text-[#F5F2EB] cursor-pointer"
              >
                Scan Another
              </button>
            </div>
          </div>
        </form>
      )}

      {stage === 'saved' && (
        <div className="luxury-card-gold p-6 sm:p-8 max-w-xl mx-auto text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#1E8F4E]/20 border border-[#1E8F4E]/50 flex items-center justify-center">
            <Check className="w-6 h-6 text-[#1E8F4E]" />
          </div>
          <h3 className="font-display-serif text-2xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
            Flyer Saved for {date}
          </h3>
          <p className="text-sm text-[#35322C] dark:text-[#D5CFC2]">
            All rates have been recorded and checked against your active price alerts.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onDoneNavigateHome}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl gold-gradient-bg text-[#0B0B0C] font-semibold text-sm cursor-pointer"
            >
              View Today&apos;s Desk
            </button>
            <button
              type="button"
              onClick={resetScanner}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl border border-black/[0.12] dark:border-white/[0.12] text-sm text-[#141416] dark:text-[#F5F2EB] cursor-pointer"
            >
              Scan Another Flyer
            </button>
          </div>
        </div>
      )}

      <p className="text-[11px] text-[#5A564E] dark:text-[#9A968E] text-center px-4">
        Prices are extracted from Fidelity flyers for information only. Always verify against the official flyer.
      </p>
    </div>
  );
};
