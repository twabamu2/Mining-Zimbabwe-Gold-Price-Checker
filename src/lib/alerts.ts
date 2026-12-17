import { GoldFlyerRecord, PriceAlert, TriggeredAlert } from '../types/gold';
import { formatUSD } from './gold';

export function evaluatePriceAlerts(
  newFlyer: GoldFlyerRecord,
  previousFlyer: GoldFlyerRecord | undefined,
  alerts: PriceAlert[]
): { triggered: TriggeredAlert[]; updatedAlerts: PriceAlert[] } {
  const triggered: TriggeredAlert[] = [];
  const now = new Date().toISOString();

  const updatedAlerts = alerts.map((alert) => {
    if (!alert.enabled) return alert;

    const currentItem = newFlyer.items.find(
      (i) => i.category.toLowerCase() === alert.category.toLowerCase()
    );
    if (!currentItem) return alert;

    let hitMessage: string | null = null;

    if (alert.condition === 'above' && currentItem.pricePerGram > alert.threshold) {
      hitMessage = `${currentItem.category} rose above ${formatUSD(alert.threshold)}/g — now ${formatUSD(currentItem.pricePerGram)}/g`;
    } else if (alert.condition === 'below' && currentItem.pricePerGram < alert.threshold) {
      hitMessage = `${currentItem.category} dropped below ${formatUSD(alert.threshold)}/g — now ${formatUSD(currentItem.pricePerGram)}/g`;
    } else if (alert.condition === 'change_pct' && previousFlyer) {
      const prevItem = previousFlyer.items.find(
        (i) => i.category.toLowerCase() === alert.category.toLowerCase()
      );
      if (prevItem && prevItem.pricePerGram > 0) {
        const pctChange =
          ((currentItem.pricePerGram - prevItem.pricePerGram) / prevItem.pricePerGram) * 100;
        if (Math.abs(pctChange) >= alert.threshold) {
          const sign = pctChange > 0 ? '+' : '';
          hitMessage = `${currentItem.category} moved ${sign}${pctChange.toFixed(2)}% (threshold ±${alert.threshold}%) to ${formatUSD(currentItem.pricePerGram)}/g`;
        }
      }
    }

    if (hitMessage) {
      triggered.push({
        alertId: alert.id,
        category: currentItem.category,
        message: hitMessage,
        triggeredAt: now,
      });
      return { ...alert, lastTriggeredAt: now };
    }

    return alert;
  });

  return { triggered, updatedAlerts };
}

export function sendBrowserNotifications(triggered: TriggeredAlert[]): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  for (const item of triggered) {
    try {
      new Notification('Gold Desk Price Alert · Mining Zimbabwe', {
        body: item.message,
        icon: '/assets/aistudio/Mining_Zimbabwe_Logo_bd29d4ee.png',
      });
    } catch {
      // Ignore environments that block direct Notification constructor
    }
  }
}
