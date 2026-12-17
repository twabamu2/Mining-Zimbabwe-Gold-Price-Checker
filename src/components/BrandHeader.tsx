import React from 'react';
import { Bell, LogIn, LogOut, Moon, Share2, ShieldCheck, Sun } from 'lucide-react';
import { ThemeMode } from '../types/gold';
import { PWAInstallButton } from './PWAInstallButton';

interface BrandHeaderProps {
  activeAlertsCount: number;
  onOpenAlerts: () => void;
  onOpenShare: () => void;
  hasData: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isSignedIn: boolean;
  isAdmin: boolean;
  userEmail: string | null;
  onOpenSignIn: () => void;
  onSignOut: () => void;
}

export const BrandHeader: React.FC<BrandHeaderProps> = ({
  activeAlertsCount,
  onOpenAlerts,
  onOpenShare,
  hasData,
  theme,
  onToggleTheme,
  isSignedIn,
  isAdmin,
  userEmail,
  onOpenSignIn,
  onSignOut,
}) => {
  return (
    <header className="sticky top-0 z-30 h-16 bg-[#F7F4ED]/90 dark:bg-[#0B0B0C]/90 backdrop-blur-xl border-b border-black/[0.08] dark:border-white/[0.08] transition-colors">
      <div className="max-w-5xl mx-auto h-full px-2.5 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="bg-white rounded-xl px-1.5 sm:px-2 py-0.5 shadow-sm border border-black/[0.06] dark:border-transparent shrink-0 overflow-hidden">
            <img
              src="/assets/aistudio/Mining_Zimbabwe_Logo_bd29d4ee.png"
              alt="Mining Zimbabwe — Gold Desk"
              referrerPolicy="no-referrer"
              className="h-[42px] w-[126px] sm:h-12 sm:w-[156px] object-cover object-center block"
            />
          </div>

          {isAdmin && (
            <span
              title={userEmail ? `Signed in as Admin (${userEmail})` : 'Admin'}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#B8902F]/15 dark:bg-[#B8902F]/20 border border-[#B8902F]/40 dark:border-[#F2D27A]/35 text-[11px] font-semibold text-[#8F6714] dark:text-[#F2D27A] shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="min-h-[44px] min-w-[34px] sm:min-w-[44px] px-1.5 sm:px-2.5 rounded-xl border border-black/[0.1] dark:border-white/[0.08] bg-white dark:bg-[#151517] hover:border-[#B8902F]/60 dark:hover:border-[#F2D27A]/40 text-[#141416] dark:text-[#F5F2EB] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-[#F2D27A]" />
                <span className="hidden lg:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-[#966D15]" />
                <span className="hidden lg:inline">Dark</span>
              </>
            )}
          </button>

          {hasData && (
            <button
              type="button"
              onClick={onOpenShare}
              aria-label="Share Price Update"
              className="min-h-[44px] min-w-[34px] sm:min-w-[44px] px-1.5 sm:px-3 rounded-xl border border-black/[0.1] dark:border-white/[0.08] bg-white dark:bg-[#151517] hover:border-[#B8902F]/60 dark:hover:border-[#F2D27A]/40 text-[#141416] dark:text-[#F5F2EB] text-xs font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A]" />
              <span className="hidden md:inline">Share Update</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAlerts}
            aria-label="Manage Price Alerts"
            className="min-h-[44px] min-w-[38px] sm:min-w-[44px] px-1.5 sm:px-2.5 rounded-xl border border-black/[0.1] dark:border-white/[0.08] bg-white dark:bg-[#151517] hover:border-[#B8902F]/60 dark:hover:border-[#F2D27A]/40 text-[#141416] dark:text-[#F5F2EB] flex items-center justify-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bell className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A]" />
            <span className="text-xs font-mono tabular-nums text-[#966D15] dark:text-[#F2D27A]">
              {activeAlertsCount}
            </span>
          </button>

          {isSignedIn ? (
            <button
              type="button"
              onClick={onSignOut}
              title={userEmail ? `Sign out (${userEmail})` : 'Sign out'}
              aria-label={isAdmin ? 'Admin Sign Out' : 'Sign Out'}
              className="min-h-[44px] min-w-[34px] sm:min-w-[44px] px-1.5 sm:px-2.5 rounded-xl border border-black/[0.1] dark:border-white/[0.08] bg-white dark:bg-[#151517] hover:border-[#D64545]/50 text-[#35322C] dark:text-[#D5CFC2] hover:text-[#D64545] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAdmin && (
                <ShieldCheck className="w-3.5 h-3.5 text-[#966D15] dark:text-[#F2D27A] md:hidden" />
              )}
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSignIn}
              aria-label="Sign In"
              className="min-h-[44px] min-w-[34px] sm:min-w-[44px] px-2 sm:px-3 rounded-xl gold-gradient-bg text-[#0B0B0C] text-xs font-semibold flex items-center justify-center gap-1.5 transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}

          <PWAInstallButton />
        </div>
      </div>
    </header>
  );
};
