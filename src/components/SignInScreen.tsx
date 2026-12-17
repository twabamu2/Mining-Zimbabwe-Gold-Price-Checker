import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Eye, LogIn, Moon, ShieldCheck, Sun, X } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { ThemeMode } from '../types/gold';

interface SignInScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onContinueAsGuest?: () => void;
  isModal?: boolean;
}

export const SignInScreen: React.FC<SignInScreenProps> = ({
  theme,
  onToggleTheme,
  onContinueAsGuest,
  isModal = false,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Sign-in was canceled. Click below whenever you are ready.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Please allow popups for this site so Google Sign-In can open.');
      } else {
        setErrorMsg('Unable to sign in right now. Please try again.');
      }
      setSigningIn(false);
    }
  };

  return (
    <div
      className={
        isModal
          ? 'fixed inset-0 z-50 bg-black/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6'
          : 'min-h-screen bg-[#F7F4ED] dark:bg-[#0B0B0C] text-[#141416] dark:text-[#F5F2EB] flex flex-col justify-between p-5 sm:p-8 transition-colors'
      }
      role={isModal ? 'dialog' : undefined}
      aria-modal={isModal ? true : undefined}
      aria-labelledby="signin-title"
    >
      <div className={isModal ? 'w-full max-w-md relative' : 'flex-1 flex items-center justify-center'}>
        <div className="luxury-card-gold w-full max-w-md p-6 sm:p-8 space-y-5 text-center animate-screen-enter relative">
          {isModal && onContinueAsGuest && (
            <button
              type="button"
              onClick={onContinueAsGuest}
              aria-label="Continue viewing live prices"
              className="absolute top-3.5 right-3.5 min-h-[44px] min-w-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.1] flex items-center justify-center text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="flex justify-center pt-1">
            <div className="bg-white rounded-2xl px-4 py-2 shadow-sm border border-black/[0.06] dark:border-transparent inline-block overflow-hidden">
              <img
                src="/assets/aistudio/Mining_Zimbabwe_Logo_bd29d4ee.png"
                alt="Mining Zimbabwe — Gold Desk"
                referrerPolicy="no-referrer"
                className="h-12 w-[164px] object-cover object-center block"
              />
            </div>
          </div>

          <div className="space-y-2">
            <h1
              id="signin-title"
              className="font-display-serif text-2xl sm:text-3xl font-bold gold-gradient-text tracking-tight"
            >
              Welcome to Gold Desk
            </h1>
            <p className="text-sm text-[#5A564E] dark:text-[#9A968E] leading-relaxed">
              Sign in with Google to sync personal price alerts or unlock Admin flyer scanning. Visitors can also browse today&apos;s published Fidelity gold rates immediately.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#D64545]/15 border border-[#D64545]/40 text-xs text-[#141416] dark:text-[#F5F2EB] text-left">
              {errorMsg}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="w-full min-h-[50px] px-5 py-3 rounded-xl gold-gradient-bg disabled:opacity-60 text-[#0B0B0C] font-semibold text-sm flex items-center justify-center gap-2.5 cursor-pointer transition-opacity hover:opacity-95"
            >
              <LogIn className="w-4 h-4" />
              {signingIn ? 'Signing In…' : 'Sign In with Google'}
            </button>

            {onContinueAsGuest && (
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="w-full min-h-[48px] px-5 py-2.5 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-white dark:bg-[#151517] hover:border-[#B8902F]/60 dark:hover:border-[#F2D27A]/40 text-[#141416] dark:text-[#F5F2EB] font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Eye className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A]" />
                View Live Gold Rates Now
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center gap-2 text-xs text-[#5A564E] dark:text-[#9A968E]">
            <ShieldCheck className="w-4 h-4 text-[#966D15] dark:text-[#F2D27A] shrink-0" />
            <span>Admin accounts automatically unlock flyer scanning</span>
          </div>
        </div>
      </div>

      {!isModal && (
        <div className="pt-6 flex justify-center">
          <div
            role="group"
            aria-label="Color theme mode"
            className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-[#151517] border border-black/[0.1] dark:border-white/[0.08]"
          >
            <button
              type="button"
              onClick={() => {
                if (theme !== 'light') onToggleTheme();
              }}
              aria-pressed={theme === 'light'}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'gold-gradient-bg text-[#0B0B0C] font-semibold'
                  : 'text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => {
                if (theme !== 'dark') onToggleTheme();
              }}
              aria-pressed={theme === 'dark'}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'gold-gradient-bg text-[#0B0B0C] font-semibold'
                  : 'text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
