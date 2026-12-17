import React from 'react';
import {
  Calculator,
  FileSpreadsheet,
  Home,
  ImagePlus,
  TrendingUp,
} from 'lucide-react';
import { AppTab } from '../types/gold';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  isAdmin: boolean;
}

const BASE_TABS: Array<{
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'scan', label: 'Upload', icon: ImagePlus, adminOnly: true },
  { id: 'calculator', label: 'Calculator', icon: Calculator },
  { id: 'history', label: 'History', icon: TrendingUp },
  { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  isAdmin,
}) => {
  const visibleTabs = BASE_TABS.filter((tab) => !tab.adminOnly || isAdmin);

  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 bg-[#F7F4ED]/95 dark:bg-[#0B0B0C]/95 backdrop-blur-xl border-t border-black/[0.08] dark:border-white/[0.08] transition-colors"
    >
      <div
        className={`max-w-3xl mx-auto grid h-14 ${
          visibleTabs.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        {visibleTabs.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'text-[#966D15] dark:text-[#F2D27A]'
                  : 'text-[#5A564E] dark:text-[#9A968E] hover:text-[#141416] dark:hover:text-[#F5F2EB]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-3 right-3 h-[2px] rounded-full gold-gradient-bg"
                />
              )}
              <Icon className="w-[18px] h-[18px]" />
              <span className="text-[11px] font-medium tracking-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
