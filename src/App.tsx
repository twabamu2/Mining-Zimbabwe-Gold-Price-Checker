import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { BellRing, X } from 'lucide-react';
import { AlertsModal } from './components/AlertsModal';
import { BottomNav } from './components/BottomNav';
import { BrandHeader } from './components/BrandHeader';
import { CalculatorView } from './components/CalculatorView';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ReportsView } from './components/ReportsView';
import { ScanView } from './components/ScanView';
import { ShareCardModal } from './components/ShareCardModal';
import { SignInScreen } from './components/SignInScreen';
import { evaluatePriceAlerts, sendBrowserNotifications } from './lib/alerts';
import {
  auth,
  clearDemoFlyersInFirestore,
  deleteFlyerFromFirestore,
  deleteUserAlertFromFirestore,
  ensureUserProfile,
  fetchPublishedFlyers,
  fetchUserAlerts,
  migrateLocalUpdatesToFirestore,
  resolveIsAdmin,
  saveFlyerToFirestore,
  saveUserAlertToFirestore,
  seedDemoFlyersToFirestore,
  subscribePublishedFlyers,
  updateUserPreferences,
} from './lib/firebase';
import { getAllUniqueCategories } from './lib/gold';
import { buildDemoFlyers, storage } from './lib/storage';
import {
  AppTab,
  GoldFlyerRecord,
  PriceAlert,
  ThemeMode,
  TriggeredAlert,
  WeightUnit,
} from './types/gold';

const DEMO_SEED_SENTINEL_KEY = 'mz_gold_desk_demo_cleared_v1';
const GUEST_DISMISSED_KEY = 'mz_gold_desk_guest_dismissed_v1';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [signInDismissed, setSignInDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(GUEST_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [signInModalOpen, setSignInModalOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [flyers, setFlyers] = useState<GoldFlyerRecord[]>(() => storage.getFlyers());
  const [alerts, setAlerts] = useState<PriceAlert[]>(() => storage.getAlerts());
  const [loadingData, setLoadingData] = useState(true);
  const [unit, setUnit] = useState<WeightUnit>(() => storage.getUnit());
  const [theme, setTheme] = useState<ThemeMode>(() => storage.getTheme());

  const [alertsModalOpen, setAlertsModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [triggeredBanners, setTriggeredBanners] = useState<TriggeredAlert[]>([]);
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0B0B0C' : '#F7F4ED');
    }
    storage.saveTheme(theme);
  }, [theme]);

  // Live Firestore subscription for published Fidelity flyers (works for shared links and signed-in users)
  useEffect(() => {
    const unsubscribe = subscribePublishedFlyers(
      (remoteFlyers) => {
        if (remoteFlyers.length > 0) {
          setFlyers(remoteFlyers);
        } else if (!user) {
          // Before an admin has published to Firestore, keep demo/cached rates visible on shared links
          setFlyers(storage.getFlyers());
        } else {
          setFlyers([]);
        }
        setLoadingData(false);
      },
      () => {
        setLoadingData(false);
      }
    );
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setAlerts(storage.getAlerts());
        setActiveTab((prev) => (prev === 'scan' ? 'home' : prev));
        setAuthReady(true);
        return;
      }

      setSignInModalOpen(false);
      setAuthReady(true);
      setLoadingData(true);
      try {
        const [adminFlag, prefs] = await Promise.all([
          resolveIsAdmin(nextUser),
          ensureUserProfile(nextUser, storage.getUnit(), storage.getTheme()),
        ]);

        setIsAdmin(adminFlag);
        if (prefs.preferredUnit) setUnit(prefs.preferredUnit);
        if (prefs.preferredTheme) setTheme(prefs.preferredTheme);

        if (adminFlag) {
          const currentRemote = await fetchPublishedFlyers();
          const migrated = await migrateLocalUpdatesToFirestore(
            currentRemote,
            nextUser.uid
          );
          if (
            !migrated &&
            currentRemote.length === 0 &&
            localStorage.getItem(DEMO_SEED_SENTINEL_KEY) !== 'true'
          ) {
            const demo = buildDemoFlyers();
            await seedDemoFlyersToFirestore(demo, nextUser.uid);
          }
        }

        const loadedAlerts = await fetchUserAlerts(nextUser.uid);
        setAlerts(loadedAlerts);
      } finally {
        setLoadingData(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const categories = useMemo(() => getAllUniqueCategories(flyers), [flyers]);
  const latestFlyer = flyers[0];
  const hasDemoData = useMemo(() => storage.hasDemoData(flyers), [flyers]);
  const activeAlertsCount = useMemo(
    () => alerts.filter((a) => a.enabled).length,
    [alerts]
  );

  const handleDismissSignIn = () => {
    setSignInDismissed(true);
    setSignInModalOpen(false);
    try {
      sessionStorage.setItem(GUEST_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleSetTheme = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    storage.saveTheme(nextTheme);
    if (user) {
      void updateUserPreferences(user.uid, { preferredTheme: nextTheme });
    }
  };

  const handleToggleTheme = () => {
    handleSetTheme(theme === 'dark' ? 'light' : 'dark');
  };

  const handleUnitChange = (nextUnit: WeightUnit) => {
    setUnit(nextUnit);
    storage.saveUnit(nextUnit);
    if (user) {
      void updateUserPreferences(user.uid, { preferredUnit: nextUnit });
    }
  };

  const handleSaveFlyer = useCallback(
    async (record: GoldFlyerRecord) => {
      if (!user || !isAdmin) return;
      const previousLatest = flyers.find((f) => f.date < record.date) ?? flyers[0];
      await saveFlyerToFirestore(record, user.uid);
      storage.saveFlyer(record);

      const { triggered, updatedAlerts } = evaluatePriceAlerts(
        record,
        previousLatest,
        alerts
      );
      if (triggered.length > 0) {
        setAlerts(updatedAlerts);
        await Promise.all(
          updatedAlerts.map((a) => saveUserAlertToFirestore(user.uid, a))
        );
        setTriggeredBanners((prev) => [...triggered, ...prev]);
        sendBrowserNotifications(triggered);
      }
    },
    [alerts, flyers, isAdmin, user]
  );

  const handleDeleteFlyer = async (date: string) => {
    if (!isAdmin) return;
    await deleteFlyerFromFirestore(date);
    storage.deleteFlyer(date);
  };

  const handleClearDemoData = async () => {
    if (!isAdmin) return;
    localStorage.setItem(DEMO_SEED_SENTINEL_KEY, 'true');
    storage.clearDemoData();
    await clearDemoFlyersInFirestore(flyers);
  };

  const handleRestoreDemoData = async () => {
    if (!user || !isAdmin) return;
    localStorage.removeItem(DEMO_SEED_SENTINEL_KEY);
    const demo = buildDemoFlyers();
    await seedDemoFlyersToFirestore(demo, user.uid);
  };

  const handleSaveAlerts = async (nextAlerts: PriceAlert[]) => {
    if (!user) {
      setAlerts(nextAlerts);
      storage.saveAlerts(nextAlerts);
      return;
    }
    const prevIds = new Set(alerts.map((a) => a.id));
    const nextIds = new Set(nextAlerts.map((a) => a.id));
    setAlerts(nextAlerts);

    const deletions = alerts
      .filter((a) => !nextIds.has(a.id))
      .map((a) => deleteUserAlertFromFirestore(user.uid, a.id));

    const upserts = nextAlerts
      .filter((a) => {
        if (!prevIds.has(a.id)) return true;
        const old = alerts.find((o) => o.id === a.id);
        return (
          !old ||
          old.enabled !== a.enabled ||
          old.threshold !== a.threshold ||
          old.condition !== a.condition ||
          old.category !== a.category
        );
      })
      .map((a) => saveUserAlertToFirestore(user.uid, a));

    await Promise.all([...deletions, ...upserts]);
  };

  const handleSignOut = async () => {
    setPendingUploadFile(null);
    await signOut(auth);
  };

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const showSignInPrompt =
    authReady && !user && (signInModalOpen || !signInDismissed);

  return (
    <div className="min-h-screen bg-[#F7F4ED] dark:bg-[#0B0B0C] text-[#141416] dark:text-[#F5F2EB] flex flex-col transition-colors">
      <BrandHeader
        activeAlertsCount={activeAlertsCount}
        onOpenAlerts={() => setAlertsModalOpen(true)}
        onOpenShare={() => setShareModalOpen(true)}
        hasData={Boolean(latestFlyer)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        isSignedIn={Boolean(user)}
        isAdmin={isAdmin}
        userEmail={user?.email ?? null}
        onOpenSignIn={() => setSignInModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 pt-5 pb-24 space-y-5">
        {/* In-App Triggered Alert Banners */}
        {triggeredBanners.length > 0 && (
          <div className="space-y-2" role="status" aria-live="polite">
            {triggeredBanners.map((banner, idx) => (
              <div
                key={`${banner.alertId}-${idx}`}
                className="p-3.5 rounded-2xl bg-[#B8902F]/15 dark:bg-[#B8902F]/20 border border-[#B8902F]/45 dark:border-[#F2D27A]/50 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#141416] dark:text-[#F5F2EB]">
                  <BellRing className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A] shrink-0" />
                  <span>{banner.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setTriggeredBanners((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="Dismiss alert banner"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#5A564E] dark:text-[#D5CFC2] hover:text-[#141416] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {loadingData && flyers.length === 0 ? (
          <div className="space-y-4">
            <div className="h-44 rounded-[20px] bg-black/[0.06] dark:bg-white/[0.05] animate-pulse" />
            <div className="h-56 rounded-[20px] bg-black/[0.05] dark:bg-white/[0.04] animate-pulse" />
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeView
                flyers={flyers}
                unit={unit}
                onChangeUnit={handleUnitChange}
                onNavigate={(tab) => {
                  if (tab === 'scan' && !isAdmin) return;
                  setActiveTab(tab);
                }}
                onOpenShare={() => setShareModalOpen(true)}
                onOpenAlerts={() => setAlertsModalOpen(true)}
                activeAlertsCount={activeAlertsCount}
                hasDemoData={hasDemoData}
                onClearDemoData={handleClearDemoData}
                onRestoreDemoData={handleRestoreDemoData}
                onQuickUploadFile={(file) => {
                  if (!isAdmin) return;
                  setPendingUploadFile(file);
                  setActiveTab('scan');
                }}
                isAdmin={isAdmin}
                theme={theme}
                onSetTheme={handleSetTheme}
              />
            )}

            {activeTab === 'scan' && (
              <ScanView
                onSaveFlyer={handleSaveFlyer}
                onDoneNavigateHome={() => setActiveTab('home')}
                initialFile={pendingUploadFile}
                onConsumeInitialFile={() => setPendingUploadFile(null)}
                isAdmin={isAdmin}
                getIdToken={getIdToken}
              />
            )}

            {activeTab === 'calculator' && (
              <CalculatorView
                latestFlyer={latestFlyer}
                onNavigate={setActiveTab}
                isAdmin={isAdmin}
              />
            )}

            {activeTab === 'history' && (
              <HistoryView
                flyers={flyers}
                unit={unit}
                onChangeUnit={handleUnitChange}
                onDeleteFlyer={handleDeleteFlyer}
                onNavigate={setActiveTab}
                isAdmin={isAdmin}
                theme={theme}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView
                flyers={flyers}
                onNavigate={setActiveTab}
                isAdmin={isAdmin}
              />
            )}
          </>
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab === 'scan' && !isAdmin) return;
          setActiveTab(tab);
        }}
        isAdmin={isAdmin}
      />

      <AlertsModal
        isOpen={alertsModalOpen}
        onClose={() => setAlertsModalOpen(false)}
        categories={categories}
        alerts={alerts}
        onSaveAlerts={handleSaveAlerts}
      />

      <ShareCardModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        flyer={latestFlyer}
      />

      {showSignInPrompt && (
        <SignInScreen
          isModal
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onContinueAsGuest={handleDismissSignIn}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
