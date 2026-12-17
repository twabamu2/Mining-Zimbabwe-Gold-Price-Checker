import { GoldFlyerRecord } from '../types/gold';
import { formatUSD, getHeadlineItem, getZimbabweTodayDate, gramToOunce } from './gold';

function buildSummaryText(latestFlyer?: GoldFlyerRecord): string {
  const headline = getHeadlineItem(latestFlyer);
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const rateLine = headline
    ? `Latest ${headline.category}: ${formatUSD(headline.pricePerGram)}/g (${formatUSD(gramToOunce(headline.pricePerGram))}/oz t) as of ${latestFlyer?.date}.`
    : 'Check daily Fidelity Printers & Refiners gold buying rates.';

  return `${rateLine}\n\nOpen Gold Desk by Mining Zimbabwe: ${appUrl}`;
}

export function getGoogleCalendarDailySyncUrl(latestFlyer?: GoldFlyerRecord): string {
  const today = getZimbabweTodayDate().replace(/-/g, '');
  const start = `${today}T090000`;
  const end = `${today}T091500`;
  const details = buildSummaryText(latestFlyer);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'Gold Desk · Daily Fidelity Gold Rates',
    dates: `${start}/${end}`,
    ctz: 'Africa/Harare',
    recur: 'RRULE:FREQ=DAILY',
    details,
    location: typeof window !== 'undefined' ? window.location.origin : 'Mining Zimbabwe Gold Desk',
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadDailyCalendarIcs(latestFlyer?: GoldFlyerRecord): void {
  const today = getZimbabweTodayDate().replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const details = buildSummaryText(latestFlyer).replace(/\n/g, '\\n');
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mining Zimbabwe//Gold Desk//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:gold-desk-daily-sync-${today}@miningzimbabwe`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Africa/Harare:${today}T090000`,
    `DTEND;TZID=Africa/Harare:${today}T091500`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:Gold Desk · Daily Fidelity Gold Rates',
    `DESCRIPTION:${details}`,
    `URL:${appUrl}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([icsLines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mining-zimbabwe-gold-desk-daily.ics';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
