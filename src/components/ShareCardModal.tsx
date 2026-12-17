import React, { useEffect, useState } from 'react';
import { Check, Download, Link2, Share2, X } from 'lucide-react';
import {
  formatFlyerDate,
  formatUSD,
  getHeadlineItem,
  gramToOunce,
  sortCategoriesByPurity,
} from '../lib/gold';
import { GoldFlyerRecord } from '../types/gold';

interface ShareCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  flyer: GoldFlyerRecord | undefined;
}

async function generateShareCardDataUrl(flyer: GoldFlyerRecord): Promise<string> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Base luxury dark background
  ctx.fillStyle = '#0B0B0C';
  ctx.fillRect(0, 0, width, height);

  // Subtle top-right radial gold aura
  const glow = ctx.createRadialGradient(840, 180, 30, 840, 180, 560);
  glow.addColorStop(0, 'rgba(242, 210, 122, 0.2)');
  glow.addColorStop(1, 'rgba(11, 11, 12, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer gold frame
  ctx.strokeStyle = 'rgba(242, 210, 122, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Load Mining Zimbabwe Logo
  const logoImg = await new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = '/assets/aistudio/Mining_Zimbabwe_Logo_bd29d4ee.png';
  });

  if (logoImg) {
    // Crisp white crest box for logo contrast
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(84, 84, 240, 108, 14);
    ctx.fill();
    ctx.drawImage(logoImg, 102, 98, 204, 80);
  }

  // Brand typography
  ctx.fillStyle = '#F2D27A';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('GOLD DESK BY MINING ZIMBABWE', logoImg ? 356 : 84, 126);

  ctx.fillStyle = '#F5F2EB';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('Daily Gold Rates', logoImg ? 356 : 84, 184);

  // Gold horizontal divider
  const lineGrad = ctx.createLinearGradient(84, 232, width - 84, 232);
  lineGrad.addColorStop(0, '#B8902F');
  lineGrad.addColorStop(0.5, '#F2D27A');
  lineGrad.addColorStop(1, '#B8902F');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(84, 232);
  ctx.lineTo(width - 84, 232);
  ctx.stroke();

  // Flyer Date & Source
  ctx.fillStyle = '#D5CFC2';
  ctx.font = '28px sans-serif';
  ctx.fillText(
    `Fidelity Printers & Refiners  ·  ${formatFlyerDate(flyer.date)}`,
    84,
    290
  );

  // Column headers
  const tableTop = 356;
  ctx.fillStyle = '#9A968E';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('PURITY', 84, tableTop);
  ctx.fillText('USD / GRAM', 470, tableTop);
  ctx.fillText('USD / TROY OZ', 775, tableTop);

  // Rows
  const items = sortCategoriesByPurity(flyer.items).slice(0, 6);
  items.forEach((item, idx) => {
    const y = tableTop + 42 + idx * 124;

    // Graphite card row
    ctx.fillStyle = idx === 0 ? 'rgba(184, 144, 47, 0.16)' : '#151517';
    ctx.beginPath();
    ctx.roundRect(84, y, width - 168, 102, 18);
    ctx.fill();

    ctx.strokeStyle =
      idx === 0 ? 'rgba(242, 210, 122, 0.55)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = idx === 0 ? '#F2D27A' : '#F5F2EB';
    ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText(item.category, 118, y + 63);

    ctx.fillStyle = '#F5F2EB';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(formatUSD(item.pricePerGram), 470, y + 62);

    ctx.fillStyle = '#F2D27A';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(formatUSD(gramToOunce(item.pricePerGram)), 775, y + 62);
  });

  // Notes
  if (flyer.notes) {
    ctx.fillStyle = '#9A968E';
    ctx.font = '22px sans-serif';
    const noteText =
      flyer.notes.length > 95 ? `${flyer.notes.slice(0, 92)}…` : flyer.notes;
    ctx.fillText(noteText, 84, 1200);
  }

  // Disclaimer footer
  ctx.fillStyle = '#757169';
  ctx.font = '20px sans-serif';
  ctx.fillText(
    'Prices extracted from Fidelity flyers for information only. Verify against official flyer.',
    84,
    1268
  );

  return canvas.toDataURL('image/png');
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  isOpen,
  onClose,
  flyer,
}) => {
  const [imageUrl, setImageUrl] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || !flyer) return;
    let active = true;
    setBusy(true);
    setCopiedLink(false);
    generateShareCardDataUrl(flyer).then((url) => {
      if (active) {
        setImageUrl(url);
        setBusy(false);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, flyer]);

  if (!isOpen || !flyer) return null;

  const handleCopyLink = async () => {
    const headline = getHeadlineItem(flyer);
    const shareUrl = window.location.origin;
    const summary = headline
      ? `Gold Desk by Mining Zimbabwe (${formatFlyerDate(flyer.date)}) — ${headline.category}: ${formatUSD(headline.pricePerGram)}/g (${formatUSD(gramToOunce(headline.pricePerGram))}/oz t)\n${shareUrl}`
      : shareUrl;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Clipboard blocked fallback
    }
  };

  const handleDownload = () => {
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `Mining_Zimbabwe_Gold_Update_${flyer.date}.png`;
    link.click();
  };

  const handleShare = async () => {
    if (!imageUrl) return;
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const file = new File(
        [blob],
        `Mining_Zimbabwe_Gold_Update_${flyer.date}.png`,
        { type: 'image/png' }
      );

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Gold Prices · ${formatFlyerDate(flyer.date)}`,
          text: `Fidelity Gold Rates (${formatFlyerDate(flyer.date)}) via Gold Desk by Mining Zimbabwe`,
        });
        return;
      }
    } catch {
      // Fallback to download below
    }
    handleDownload();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-card-title"
      className="fixed inset-0 z-50 bg-black/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-white dark:bg-[#151517] border border-black/[0.12] dark:border-white/[0.12] rounded-[20px] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="share-card-title"
              className="font-display-serif text-lg font-semibold text-[#141416] dark:text-[#F5F2EB]"
            >
              Share Price Update
            </h2>
            <p className="text-xs text-[#5A564E] dark:text-[#9A968E]">
              1080 × 1350 branded card for WhatsApp &amp; social
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.1] flex items-center justify-center text-[#35322C] dark:text-[#D5CFC2] hover:text-[#141416] dark:hover:text-[#F5F2EB] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl overflow-hidden bg-[#0B0B0C] border border-black/[0.1] dark:border-white/[0.08] aspect-[4/5] flex items-center justify-center">
          {busy || !imageUrl ? (
            <div className="text-xs text-[#9A968E]">Rendering branded card…</div>
          ) : (
            <img
              src={imageUrl}
              alt="Mining Zimbabwe branded gold price card"
              className="w-full h-full object-contain"
            />
          )}
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={!imageUrl}
              onClick={handleDownload}
              className="min-h-[44px] px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-[#F7F4ED] dark:bg-[#0B0B0C] hover:border-[#B8902F]/60 dark:hover:border-[#F2D27A]/40 text-xs sm:text-sm font-medium text-[#141416] dark:text-[#F5F2EB] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A]" />
              Download PNG
            </button>
            <button
              type="button"
              disabled={!imageUrl}
              onClick={handleShare}
              className="min-h-[44px] px-4 rounded-xl gold-gradient-bg text-[#0B0B0C] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Share Card
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyLink}
            className="w-full min-h-[44px] px-4 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-white dark:bg-[#0B0B0C]/60 hover:border-[#B8902F]/60 dark:hover:border-[#F2D27A]/40 text-xs sm:text-sm font-medium text-[#141416] dark:text-[#F5F2EB] flex items-center justify-center gap-2 cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-4 h-4 text-[#1E8F4E]" />
                Copied Live Link &amp; Today&apos;s Rates
              </>
            ) : (
              <>
                <Link2 className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A]" />
                Copy App Link with Today&apos;s Update
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
