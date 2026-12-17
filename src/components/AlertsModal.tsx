import React, { useState } from 'react';
import { Bell, BellRing, Plus, Trash2, X } from 'lucide-react';
import { formatUSD } from '../lib/gold';
import { AlertCondition, PriceAlert } from '../types/gold';

interface AlertsModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: string[];
  alerts: PriceAlert[];
  onSaveAlerts: (alerts: PriceAlert[]) => void;
}

export const AlertsModal: React.FC<AlertsModalProps> = ({
  isOpen,
  onClose,
  categories,
  alerts,
  onSaveAlerts,
}) => {
  const defaultCats = categories.length > 0 ? categories : ['24K', '22K', '21K', '18K'];
  const [category, setCategory] = useState<string>(defaultCats[0]);
  const [condition, setCondition] = useState<AlertCondition>('above');
  const [thresholdStr, setThresholdStr] = useState<string>('90');
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  if (!isOpen) return null;

  const handleRequestPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotifStatus(result);
    } catch {
      // Ignore permission dialog cancellation
    }
  };

  const handleAddAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const threshold = parseFloat(thresholdStr);
    if (!Number.isFinite(threshold) || threshold <= 0) return;

    const next: PriceAlert = {
      id: `alert-${Date.now()}`,
      category: defaultCats.includes(category) ? category : defaultCats[0],
      condition,
      threshold: Number(threshold.toFixed(2)),
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    onSaveAlerts([next, ...alerts]);
  };

  const toggleAlert = (id: string) => {
    onSaveAlerts(
      alerts.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))
    );
  };

  const removeAlert = (id: string) => {
    onSaveAlerts(alerts.filter((a) => a.id !== id));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="alerts-dialog-title"
      className="fixed inset-0 z-50 bg-black/60 dark:bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#151517] border border-black/[0.12] dark:border-white/[0.12] rounded-t-[24px] sm:rounded-[20px] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="alerts-dialog-title"
              className="font-display-serif text-xl font-semibold text-[#141416] dark:text-[#F5F2EB]"
            >
              Price Alerts
            </h2>
            <p className="text-xs text-[#5A564E] dark:text-[#9A968E] mt-0.5">
              Checked automatically whenever a new flyer is saved.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close alerts modal"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.1] flex items-center justify-center text-[#35322C] dark:text-[#D5CFC2] hover:text-[#141416] dark:hover:text-[#F5F2EB] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {notifStatus !== 'unsupported' && (
          <div className="p-3.5 rounded-2xl bg-[#F7F4ED] dark:bg-[#0B0B0C]/70 border border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#35322C] dark:text-[#D5CFC2]">
              <BellRing className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A] shrink-0" />
              <span>
                {notifStatus === 'granted'
                  ? 'Browser notifications are enabled.'
                  : notifStatus === 'denied'
                  ? 'Browser notifications were blocked in settings.'
                  : 'Get notified in your browser when an alert triggers.'}
              </span>
            </div>
            {notifStatus === 'default' && (
              <button
                type="button"
                onClick={handleRequestPermission}
                className="min-h-[44px] px-3.5 rounded-xl gold-gradient-bg text-[#0B0B0C] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Enable Notifications
              </button>
            )}
          </div>
        )}

        <form
          onSubmit={handleAddAlert}
          className="p-4 rounded-2xl bg-[#F7F4ED] dark:bg-[#0B0B0C]/60 border border-black/[0.08] dark:border-white/[0.08] space-y-3"
        >
          <div className="text-xs font-medium text-[#966D15] dark:text-[#F2D27A]">
            Add Alert Rule
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Alert purity category"
              className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#151517] border border-black/[0.12] dark:border-white/[0.12] text-sm text-[#141416] dark:text-[#F5F2EB]"
            >
              {defaultCats.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as AlertCondition)}
              aria-label="Alert condition"
              className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#151517] border border-black/[0.12] dark:border-white/[0.12] text-sm text-[#141416] dark:text-[#F5F2EB]"
            >
              <option value="above">Above ($/g)</option>
              <option value="below">Below ($/g)</option>
              <option value="change_pct">Changes by ±%</option>
            </select>

            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={thresholdStr}
              onChange={(e) => setThresholdStr(e.target.value)}
              placeholder={condition === 'change_pct' ? 'e.g. 2.0' : 'e.g. 90.00'}
              className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#151517] border border-black/[0.12] dark:border-white/[0.12] text-sm font-mono tabular-nums text-[#141416] dark:text-[#F5F2EB]"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl gold-gradient-bg text-[#0B0B0C] font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Save Alert Rule
          </button>
        </form>

        <div className="space-y-2.5">
          {alerts.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#5A564E] dark:text-[#9A968E] border border-black/[0.08] dark:border-white/[0.06] rounded-2xl">
              <Bell className="w-5 h-5 mx-auto mb-2 text-[#5A564E] dark:text-[#9A968E]" />
              No price alerts configured yet. Add a rule above to watch your target rates.
            </div>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className="p-3.5 rounded-2xl bg-[#F7F4ED] dark:bg-[#0B0B0C]/60 border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#141416] dark:text-[#F5F2EB]">
                    {alert.category}{' '}
                    <span className="font-normal text-[#35322C] dark:text-[#D5CFC2]">
                      {alert.condition === 'above'
                        ? `above ${formatUSD(alert.threshold)}/g`
                        : alert.condition === 'below'
                        ? `below ${formatUSD(alert.threshold)}/g`
                        : `changes by more than ${alert.threshold}%`}
                    </span>
                  </div>
                  {alert.lastTriggeredAt && (
                    <div className="text-[11px] text-[#966D15] dark:text-[#F2D27A] mt-0.5">
                      Last triggered {new Date(alert.lastTriggeredAt).toLocaleDateString()}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={alert.enabled}
                    aria-label={`Toggle alert for ${alert.category}`}
                    onClick={() => toggleAlert(alert.id)}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                      alert.enabled
                        ? 'bg-[#1E8F4E]/15 dark:bg-[#1E8F4E]/20 border-[#1E8F4E]/50 text-[#1E8F4E]'
                        : 'bg-white dark:bg-[#151517] border-black/[0.1] dark:border-white/[0.1] text-[#5A564E] dark:text-[#9A968E]'
                    }`}
                  >
                    {alert.enabled ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeAlert(alert.id)}
                    aria-label="Delete alert"
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#5A564E] dark:text-[#9A968E] hover:text-[#D64545] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <p className="text-[11px] text-[#5A564E] dark:text-[#9A968E] leading-relaxed border-t border-black/[0.08] dark:border-white/[0.08] pt-3">
          Note: In-app banners and browser notifications run when a new flyer is saved in this app. True background push notifications need a backend in a production version.
        </p>
      </div>
    </div>
  );
};
