import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, ImagePlus } from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  formatFlyerDate,
  formatUSD,
  getAllUniqueCategories,
  gramToOunce,
} from '../lib/gold';
import { AppTab, GoldFlyerRecord } from '../types/gold';

interface ReportsViewProps {
  flyers: GoldFlyerRecord[];
  onNavigate: (tab: AppTab) => void;
  isAdmin: boolean;
}

async function loadLogoAsDataUrl(): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = '/assets/aistudio/Mining_Zimbabwe_Logo_bd29d4ee.png';
  });
}

function renderTrendChartDataUrl(
  rows: Array<{ date: string; category: string; pricePerGram: number }>,
  chartTitle: string
): string | null {
  if (rows.length === 0) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Dark luxury chart panel
  ctx.fillStyle = '#0B0B0C';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#B8902F';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);

  ctx.fillStyle = '#F2D27A';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(chartTitle, 32, 38);

  // Use primary category from rows
  const targetCategory = rows[0].category;
  const series = rows
    .filter((r) => r.category === targetCategory)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (series.length < 2) {
    ctx.fillStyle = '#9A968E';
    ctx.font = '16px sans-serif';
    ctx.fillText(
      `Insufficient multiple dates for ${targetCategory} trend line (${series.length} entry).`,
      32,
      180
    );
    return canvas.toDataURL('image/png');
  }

  const padL = 78;
  const padR = 36;
  const padT = 64;
  const padB = 54;
  const plotW = canvas.width - padL - padR;
  const plotH = canvas.height - padT - padB;

  const vals = series.map((s) => s.pricePerGram);
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const range = maxVal - minVal || 1;

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#9A968E';
  ctx.font = '13px monospace';

  for (let i = 0; i <= 4; i++) {
    const y = padT + (plotH * i) / 4;
    const val = maxVal - (range * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();
    ctx.fillText(`$${val.toFixed(2)}`, 12, y + 4);
  }

  // Gold gradient fill
  const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
  grad.addColorStop(0, 'rgba(242, 210, 122, 0.35)');
  grad.addColorStop(1, 'rgba(184, 144, 47, 0.0)');

  const pts = series.map((s, idx) => ({
    x: padL + (plotW * idx) / (series.length - 1),
    y: padT + plotH - ((s.pricePerGram - minVal) / range) * plotH,
    date: s.date,
  }));

  ctx.beginPath();
  ctx.moveTo(pts[0].x, padT + plotH);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineTo(pts[pts.length - 1].x, padT + plotH);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Line
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = '#F2D27A';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Points & X-axis edge dates
  ctx.fillStyle = '#F2D27A';
  pts.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#D5CFC2';
  ctx.font = '13px sans-serif';
  ctx.fillText(series[0].date, padL, canvas.height - 20);
  const endLabel = series[series.length - 1].date;
  ctx.fillText(endLabel, padL + plotW - ctx.measureText(endLabel).width, canvas.height - 20);

  return canvas.toDataURL('image/png');
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  flyers,
  onNavigate,
  isAdmin,
}) => {
  const categories = useMemo(() => getAllUniqueCategories(flyers), [flyers]);

  const sortedDates = useMemo(
    () => flyers.map((f) => f.date).sort((a, b) => a.localeCompare(b)),
    [flyers]
  );

  const [startDate, setStartDate] = useState<string>(sortedDates[0] || '');
  const [endDate, setEndDate] = useState<string>(
    sortedDates[sortedDates.length - 1] || ''
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [exporting, setExporting] = useState<'xlsx' | 'pdf' | null>(null);

  const filteredRows = useMemo(() => {
    const rows: Array<{
      date: string;
      category: string;
      pricePerGram: number;
      pricePerOunce: number;
      notes: string;
      source: string;
    }> = [];

    const chronological = [...flyers].sort((a, b) => b.date.localeCompare(a.date));
    for (const flyer of chronological) {
      if (startDate && flyer.date < startDate) continue;
      if (endDate && flyer.date > endDate) continue;

      for (const item of flyer.items) {
        if (categoryFilter !== 'ALL' && item.category !== categoryFilter) continue;
        rows.push({
          date: flyer.date,
          category: item.category,
          pricePerGram: item.pricePerGram,
          pricePerOunce: Number(gramToOunce(item.pricePerGram).toFixed(2)),
          notes: flyer.notes,
          source: flyer.source,
        });
      }
    }
    return rows;
  }, [flyers, startDate, endDate, categoryFilter]);

  if (flyers.length === 0) {
    return (
      <div className="animate-screen-enter">
        <div className="luxury-card p-8 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[#B8902F]/15 border border-[#B8902F]/35 dark:border-[#F2D27A]/30 flex items-center justify-center">
            <FileSpreadsheet className="w-6 h-6 text-[#966D15] dark:text-[#F2D27A]" />
          </div>
          <h2 className="font-display-serif text-xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
            No Records Available for Export
          </h2>
          <p className="text-sm text-[#5A564E] dark:text-[#9A968E] mt-2 mb-5">
            {isAdmin
              ? 'Scan or save at least one Fidelity gold flyer before generating Excel or PDF reports.'
              : 'Excel and PDF reports will be available once Fidelity flyer records are loaded.'}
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

  const handleExportExcel = () => {
    if (filteredRows.length === 0) return;
    setExporting('xlsx');
    try {
      const sheetRows = filteredRows.map((r) => ({
        Date: r.date,
        Category: r.category,
        'Price Per Gram (USD)': r.pricePerGram,
        'Price Per Troy Oz (USD)': r.pricePerOunce,
        Source: r.source,
        Notes: r.notes,
      }));
      const worksheet = XLSX.utils.json_to_sheet(sheetRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Fidelity Gold Prices');
      XLSX.writeFile(
        workbook,
        `Mining_Zimbabwe_Gold_Report_${startDate || 'all'}_to_${endDate || 'latest'}.xlsx`
      );
    } finally {
      setExporting(null);
    }
  };

  const handleExportPDF = async () => {
    if (filteredRows.length === 0) return;
    setExporting('pdf');
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();

      // Header band
      doc.setFillColor(11, 11, 12);
      doc.rect(0, 0, pageWidth, 88, 'F');

      const logoDataUrl = await loadLogoAsDataUrl();
      if (logoDataUrl) {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(36, 20, 108, 46, 4, 4, 'F');
        doc.addImage(logoDataUrl, 'PNG', 42, 24, 96, 38);
      }

      doc.setTextColor(242, 210, 122);
      doc.setFont('times', 'bold');
      doc.setFontSize(18);
      doc.text('GOLD DESK BY MINING ZIMBABWE', logoDataUrl ? 160 : 36, 40);

      doc.setTextColor(213, 207, 194);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(
        'Fidelity Printers and Refiners — Historical Gold Price Report',
        logoDataUrl ? 160 : 36,
        58
      );

      // Gold divider line
      doc.setDrawColor(184, 144, 47);
      doc.setLineWidth(2);
      doc.line(36, 88, pageWidth - 36, 88);

      // Generated metadata
      doc.setTextColor(60, 60, 65);
      doc.setFontSize(9.5);
      const generatedDate = new Date().toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      doc.text(`Generated: ${generatedDate}`, 36, 110);
      doc.text(
        `Range: ${startDate || 'Earliest'} to ${endDate || 'Latest'}   |   Category: ${categoryFilter}   |   Entries: ${filteredRows.length}`,
        36,
        125
      );

      // Chart image
      const chartCategory =
        categoryFilter === 'ALL' ? categories[0] || filteredRows[0].category : categoryFilter;
      const chartImage = renderTrendChartDataUrl(
        filteredRows.filter((r) => r.category === chartCategory),
        `${chartCategory} USD/Gram Price Trend`
      );

      let nextY = 142;
      if (chartImage) {
        doc.addImage(chartImage, 'PNG', 36, nextY, pageWidth - 72, 185);
        nextY += 202;
      }

      // Summary table
      autoTable(doc, {
        startY: nextY,
        head: [['Date', 'Category', 'USD / Gram', 'USD / Troy Oz', 'Source']],
        body: filteredRows.map((r) => [
          formatFlyerDate(r.date),
          r.category,
          formatUSD(r.pricePerGram),
          formatUSD(r.pricePerOunce),
          r.source,
        ]),
        theme: 'grid',
        headStyles: {
          fillColor: [21, 21, 23],
          textColor: [242, 210, 122],
          fontStyle: 'bold',
          fontSize: 9,
        },
        styles: {
          fontSize: 8.5,
          cellPadding: 6,
          textColor: [30, 30, 34],
        },
        alternateRowStyles: {
          fillColor: [248, 246, 240],
        },
        margin: { left: 36, right: 36 },
      });

      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 125);
      doc.text(
        'Prices are extracted from Fidelity flyers for information only. Always verify against the official flyer.',
        36,
        pageHeight - 24
      );

      doc.save(
        `Mining_Zimbabwe_Gold_Report_${startDate || 'all'}_to_${endDate || 'latest'}.pdf`
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="animate-screen-enter space-y-6">
      <div>
        <h2 className="font-display-serif text-2xl font-semibold text-[#141416] dark:text-[#F5F2EB]">
          Reports &amp; Exports
        </h2>
        <p className="text-xs sm:text-sm text-[#5A564E] dark:text-[#9A968E] mt-0.5">
          Filter your Fidelity gold ledger and download branded PDF or Excel spreadsheets.
        </p>
      </div>

      {/* Filter Controls */}
      <section className="luxury-card p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-xs text-[#5A564E] dark:text-[#9A968E] block mb-1.5">
              Start Date
            </span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F4ED] dark:bg-[#0B0B0C] border border-black/[0.12] dark:border-white/[0.12] focus:border-[#B8902F] dark:focus:border-[#F2D27A] outline-none text-sm text-[#141416] dark:text-[#F5F2EB] font-mono"
            />
          </label>

          <label className="block">
            <span className="text-xs text-[#5A564E] dark:text-[#9A968E] block mb-1.5">
              End Date
            </span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F4ED] dark:bg-[#0B0B0C] border border-black/[0.12] dark:border-white/[0.12] focus:border-[#B8902F] dark:focus:border-[#F2D27A] outline-none text-sm text-[#141416] dark:text-[#F5F2EB] font-mono"
            />
          </label>

          <label className="block">
            <span className="text-xs text-[#5A564E] dark:text-[#9A968E] block mb-1.5">
              Purity Category
            </span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F4ED] dark:bg-[#0B0B0C] border border-black/[0.12] dark:border-white/[0.12] focus:border-[#B8902F] dark:focus:border-[#F2D27A] outline-none text-sm text-[#141416] dark:text-[#F5F2EB]"
            >
              <option value="ALL">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
          <button
            type="button"
            disabled={filteredRows.length === 0 || exporting !== null}
            onClick={handleExportExcel}
            className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl border border-[#1E8F4E]/50 bg-[#1E8F4E]/15 hover:bg-[#1E8F4E]/25 disabled:opacity-40 text-[#141416] dark:text-[#F5F2EB] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#1E8F4E]" />
            {exporting === 'xlsx' ? 'Generating Excel…' : 'Export Excel (.xlsx)'}
          </button>

          <button
            type="button"
            disabled={filteredRows.length === 0 || exporting !== null}
            onClick={handleExportPDF}
            className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl gold-gradient-bg disabled:opacity-40 text-[#0B0B0C] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            {exporting === 'pdf' ? 'Building Branded PDF…' : 'Export Branded PDF'}
          </button>

          <span className="text-xs text-[#5A564E] dark:text-[#9A968E] sm:ml-auto font-mono tabular-nums">
            {filteredRows.length} matching rows
          </span>
        </div>
      </section>

      {/* Preview Table */}
      <section className="luxury-card p-5 sm:p-6 overflow-x-auto">
        <h3 className="font-display-serif text-lg font-semibold text-[#141416] dark:text-[#F5F2EB] mb-4">
          Report Preview
        </h3>
        {filteredRows.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#5A564E] dark:text-[#9A968E]">
            No flyer records match the selected date range and category.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[540px]">
            <thead>
              <tr className="border-b border-black/[0.1] dark:border-white/[0.1] text-xs text-[#5A564E] dark:text-[#9A968E]">
                <th className="py-2.5 pr-4 font-medium">Date</th>
                <th className="py-2.5 pr-4 font-medium">Category</th>
                <th className="py-2.5 pr-4 font-medium text-right">Per Gram</th>
                <th className="py-2.5 pr-4 font-medium text-right">Per Troy Oz</th>
                <th className="py-2.5 font-medium text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06] text-xs sm:text-sm">
              {filteredRows.slice(0, 40).map((row, i) => (
                <tr key={`${row.date}-${row.category}-${i}`}>
                  <td className="py-3 pr-4 text-[#141416] dark:text-[#F5F2EB]">
                    {formatFlyerDate(row.date)}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-[#966D15] dark:text-[#F2D27A]">
                    {row.category}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#141416] dark:text-[#F5F2EB]">
                    {formatUSD(row.pricePerGram)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#35322C] dark:text-[#D5CFC2]">
                    {formatUSD(row.pricePerOunce)}
                  </td>
                  <td className="py-3 text-right text-[#5A564E] dark:text-[#9A968E] capitalize">
                    {row.source}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <p className="text-[11px] text-[#5A564E] dark:text-[#9A968E] text-center px-4">
        Prices are extracted from Fidelity flyers for information only. Always verify against the official flyer.
      </p>
    </div>
  );
};
