import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while syncing your Gold Desk data.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'You do not have permission to perform this action.';
      }

      return (
        <div className="min-h-screen bg-[#F7F4ED] dark:bg-[#0B0B0C] text-[#141416] dark:text-[#F5F2EB] flex items-center justify-center p-6">
          <div className="luxury-card-gold max-w-md w-full p-7 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#D64545]/15 border border-[#D64545]/40 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-[#D64545]" />
            </div>
            <h1 className="font-display-serif text-xl font-semibold">
              Gold Desk Notice
            </h1>
            <p className="text-sm text-[#5A564E] dark:text-[#9A968E] leading-relaxed">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl gold-gradient-bg text-[#0B0B0C] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Gold Desk
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
