import React, { useEffect, useMemo, useState } from 'react';
import { Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const {
    canPromptNative,
    isInstalled,
    isInIframe,
    isIOS,
    shouldShow,
    install,
    dismissOneTime,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const installTabUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/';
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('install', '1');
      return url.toString();
    } catch {
      return '/?install=1';
    }
  }, []);

  // When opened via the "Open & Add to Home Screen" tab (?install=1), present a 1-tap prompt as soon as native install is ready
  useEffect(() => {
    if (typeof window === 'undefined' || isInstalled || isInIframe || !shouldShow) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('install') === '1' && canPromptNative) {
      setShowGuide(true);
    }
  }, [canPromptNative, isInIframe, isInstalled, shouldShow]);

  if (!shouldShow && !showGuide) {
    return null;
  }

  const clearInstallQueryParam = () => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('install')) {
        url.searchParams.delete('install');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // Ignore history errors
    }
  };

  const handleInstallClick = async () => {
    if (canPromptNative) {
      const result = await install();
      if (result === 'accepted') {
        setShowGuide(false);
        clearInstallQueryParam();
        return;
      }
      if (result === 'dismissed') {
        return;
      }
    }
    setShowGuide(true);
  };

  const handleCloseOnly = () => {
    setShowGuide(false);
    clearInstallQueryParam();
  };

  const handleDismissForever = () => {
    setShowGuide(false);
    clearInstallQueryParam();
    dismissOneTime();
  };

  return (
    <>
      {shouldShow && (
        <button
          type="button"
          onClick={handleInstallClick}
          title="Install Gold Desk to Home Screen"
          aria-label="Install Gold Desk App"
          className="min-h-[44px] px-2.5 sm:px-3 rounded-xl border border-[#B8902F]/55 dark:border-[#F2D27A]/45 bg-[#B8902F]/12 dark:bg-[#F2D27A]/12 hover:bg-[#B8902F]/20 dark:hover:bg-[#F2D27A]/20 text-[#8F6714] dark:text-[#F2D27A] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Install</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#F7F4ED] dark:bg-[#151517] border border-[#B8902F]/40 dark:border-[#F2D27A]/30 p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#B8902F]/15 border border-[#B8902F]/35 dark:border-[#F2D27A]/30 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-[#966D15] dark:text-[#F2D27A]" />
                </div>
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display-serif text-lg font-semibold text-[#141416] dark:text-[#F5F2EB]"
                  >
                    Add Gold Desk to Home Screen
                  </h3>
                  <p className="text-xs text-[#5A564E] dark:text-[#9A968E]">
                    Install for instant daily gold price access
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseOnly}
                aria-label="Close install dialog"
                className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {canPromptNative ? (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm text-[#35322C] dark:text-[#D5CFC2] leading-relaxed">
                  Your browser is ready to add Gold Desk directly to your device home screen.
                </p>
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="w-full min-h-[44px] rounded-xl gold-gradient-bg text-[#0B0B0C] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 transition-opacity"
                >
                  <Download className="w-4 h-4" />
                  Add to Home Screen Now
                </button>
              </div>
            ) : isInIframe ? (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm text-[#35322C] dark:text-[#D5CFC2] leading-relaxed">
                  Browsers require opening the app directly (outside the preview frame) to show the Home Screen install prompt.
                </p>
                <a
                  href={installTabUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleCloseOnly}
                  className="w-full min-h-[44px] px-4 rounded-xl gold-gradient-bg text-[#0B0B0C] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open App to Install
                </a>
              </div>
            ) : isIOS ? (
              <ol className="space-y-2.5 text-xs sm:text-sm text-[#35322C] dark:text-[#D5CFC2] bg-white/80 dark:bg-[#0B0B0C]/60 rounded-xl p-3.5 border border-black/[0.08] dark:border-white/[0.08]">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-[#966D15] dark:text-[#F2D27A]">1.</span>
                  <span>
                    Tap the{' '}
                    <strong className="inline-flex items-center gap-1">
                      <Share className="w-3.5 h-3.5 inline" /> Share
                    </strong>{' '}
                    button in Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-[#966D15] dark:text-[#F2D27A]">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-[#966D15] dark:text-[#F2D27A]">3.</span>
                  <span>
                    Tap <strong>Add</strong> in the top right corner.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs sm:text-sm text-[#35322C] dark:text-[#D5CFC2] bg-white/80 dark:bg-[#0B0B0C]/60 rounded-xl p-3.5 border border-black/[0.08] dark:border-white/[0.08]">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-[#966D15] dark:text-[#F2D27A]">1.</span>
                  <span>
                    Open your browser menu (<strong>⋮</strong> on Android/Chrome or the install icon in the desktop address bar).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-[#966D15] dark:text-[#F2D27A]">2.</span>
                  <span>
                    Select <strong>Add to Home screen</strong> or <strong>Install Gold Desk</strong>.
                  </span>
                </li>
              </ol>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleDismissForever}
                className="flex-1 min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#0B0B0C] text-xs font-medium text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-white cursor-pointer"
              >
                Don&apos;t show again
              </button>
              <button
                type="button"
                onClick={handleCloseOnly}
                className="flex-1 min-h-[44px] rounded-xl border border-[#B8902F]/40 dark:border-[#F2D27A]/35 text-xs font-semibold text-[#8F6714] dark:text-[#F2D27A] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
