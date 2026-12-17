import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __pwaDeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

const INSTALL_DONE_KEY = 'mz_gold_desk_install_done_v2';

function readInstallDone(): boolean {
  try {
    return localStorage.getItem(INSTALL_DONE_KEY) === 'true';
  } catch {
    return false;
  }
}

function persistInstallDone(): void {
  try {
    localStorage.setItem(INSTALL_DONE_KEY, 'true');
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

function checkIsInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(() =>
      typeof window !== 'undefined' ? window.__pwaDeferredPrompt ?? null : null
    );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  });
  const [isDismissed, setIsDismissed] = useState<boolean>(() => readInstallDone());
  const [isInIframe] = useState<boolean>(() =>
    typeof window !== 'undefined' ? checkIsInIframe() : false
  );
  const [isIOS] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const ua = window.navigator.userAgent.toLowerCase();
    return (
      /iphone|ipad|ipod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const syncStandalone = () => {
      const standalone =
        mediaQuery.matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      if (standalone) {
        setIsInstalled(true);
        setIsDismissed(true);
        persistInstallDone();
      }
    };

    syncStandalone();

    const syncFromGlobal = () => {
      if (window.__pwaDeferredPrompt) {
        setDeferredPrompt(window.__pwaDeferredPrompt);
      }
    };

    syncFromGlobal();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      window.__pwaDeferredPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      window.__pwaDeferredPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
      setIsDismissed(true);
      persistInstallDone();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('pwa-prompt-available', syncFromGlobal);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('pwa-app-installed', handleAppInstalled);
    mediaQuery.addEventListener?.('change', syncStandalone);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('pwa-prompt-available', syncFromGlobal);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('pwa-app-installed', handleAppInstalled);
      mediaQuery.removeEventListener?.('change', syncStandalone);
    };
  }, []);

  const dismissOneTime = useCallback(() => {
    persistInstallDone();
    setIsDismissed(true);
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = deferredPrompt ?? window.__pwaDeferredPrompt ?? null;
    if (!promptEvent) return 'unavailable';

    window.__pwaDeferredPrompt = null;
    setDeferredPrompt(null);

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setIsDismissed(true);
        persistInstallDone();
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      return 'unavailable';
    }
  }, [deferredPrompt]);

  return {
    canPromptNative: !!(deferredPrompt ?? (typeof window !== 'undefined' ? window.__pwaDeferredPrompt : null)),
    isInstalled,
    isDismissed,
    isInIframe,
    isIOS,
    shouldShow: !isInstalled && !isDismissed,
    install,
    dismissOneTime,
  };
}
