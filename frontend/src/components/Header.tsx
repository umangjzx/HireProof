import React from 'react';
import {
  Activity,
  BookOpen,
  Building2,
  Clock,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import type { HealthResponse, RecentCaseItem, VerdictType } from '../types';

export type AppTab = 'scanner' | 'portal' | 'guide';

interface HeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  health: HealthResponse | null;
  healthError: boolean;
  recentCases: RecentCaseItem[];
  activeCaseId: string | null;
  onSelectRecent: (id: string) => void;
  onNewScan: () => void;
}

const VERDICT_DOT: Record<VerdictType, string> = {
  do_not_pay: 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.65)]',
  verify: 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]',
  safe: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]',
};

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  health,
  healthError,
  recentCases,
  activeCaseId,
  onSelectRecent,
  onNewScan,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-900/8 bg-white/72 backdrop-blur-2xl shadow-[0_4px_30px_-14px_rgba(15,23,42,0.12)]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 sm:py-3 lg:px-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            onTabChange('scanner');
            onNewScan();
          }}
          className="group flex items-center gap-3 rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-600 to-violet-600 shadow-[0_8px_22px_-6px_rgba(79,70,229,0.55)] transition-transform duration-200 group-hover:scale-105">
            <div className="absolute inset-[1.5px] rounded-[14px] bg-white/95" />
            <svg viewBox="0 0 36 36" className="relative h-6 w-6" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="hpShield" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#0284C7" />
                  <stop offset="1" stopColor="#6366F1" />
                </linearGradient>
              </defs>
              <path
                d="M18 3L5 7.8V16.8C5 24.4 10.5 30.8 18 33C25.5 30.8 31 24.4 31 16.8V7.8L18 3Z"
                fill="url(#hpShield)"
                fillOpacity="0.12"
                stroke="url(#hpShield)"
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <path
                d="M12.5 18.2L16.3 22L24 13.8"
                stroke="#059669"
                strokeWidth="2.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                HireProof
              </span>
              <span className="rounded-full border border-sky-200 bg-gradient-to-r from-sky-50 to-indigo-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-700">
                Firewall
              </span>
            </div>
            <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
              Agentic Offer Verification Engine
            </p>
          </div>
        </button>

        {/* Center Floating Glass Pill Nav */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center rounded-full border border-slate-200/90 bg-slate-100/80 sm:flex p-1 shadow-inner backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => onTabChange('scanner')}
            className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 sm:text-sm ${
              activeTab === 'scanner'
                ? 'bg-white text-slate-900 shadow-[0_4px_14px_-4px_rgba(14,165,233,0.35),0_0_0_1px_rgba(14,165,233,0.22)]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="h-4 w-4 text-sky-600" />
            <span>Offer Scanner</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('portal')}
            className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 sm:text-sm ${
              activeTab === 'portal'
                ? 'bg-white text-slate-900 shadow-[0_4px_14px_-4px_rgba(99,102,241,0.35),0_0_0_1px_rgba(99,102,241,0.24)]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="h-4 w-4 text-indigo-600" />
            <span>Placement Portal</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('guide')}
            className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 sm:text-sm ${
              activeTab === 'guide'
                ? 'bg-white text-slate-900 shadow-[0_4px_14px_-4px_rgba(16,185,129,0.35),0_0_0_1px_rgba(16,185,129,0.24)]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-4 w-4 text-emerald-600" />
            <span>How It Works &amp; Help</span>
          </button>
        </nav>

        {/* Right Status & Recent Switcher */}
        <div className="flex items-center gap-2.5">
          {recentCases.length > 0 && activeTab === 'scanner' && (
            <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-2.5 py-1 shadow-xs lg:flex">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-[11px] font-medium text-slate-500">Recent:</span>
              {recentCases.slice(0, 3).map((item) => {
                const isSelected = item.id === activeCaseId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectRecent(item.id)}
                    title={`${item.company || 'Unnamed offer'} (${item.verdict || 'pending'})`}
                    className={`flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium transition ${
                      isSelected
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        item.verdict ? VERDICT_DOT[item.verdict] : 'bg-slate-400'
                      }`}
                    />
                    <span className="max-w-[82px] truncate">
                      {item.company || item.role || 'Offer'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Live Engine Health Pill */}
          <div
            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold shadow-xs ${
              healthError
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : health?.ok
                  ? 'border-emerald-200 bg-emerald-50/90 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-500'
            }`}
            title={
              health
                ? `API Online · Planner: ${health.llm === 'none' ? 'Deterministic Rules' : health.llm}`
                : 'Checking backend connection'
            }
          >
            {healthError ? (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                <span>API Offline</span>
              </>
            ) : health?.ok ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <span className="hidden sm:inline">
                  {health.llm === 'none' ? 'Rules Engine' : `AI: ${health.llm}`}
                </span>
                <span className="sm:hidden">Online</span>
              </>
            ) : (
              <>
                <Activity className="h-3.5 w-3.5 animate-pulse" />
                <span>Connecting…</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Crisp holographic core-rule ribbon */}
      <div className="border-t border-slate-200/70 bg-gradient-to-r from-sky-50/80 via-indigo-50/75 to-emerald-50/80 px-4 py-1.5 text-center text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3 w-3 text-indigo-600" />
          <span>
            <strong className="hidden font-semibold text-slate-900 sm:inline">Golden Rule: </strong>
            A real company never charges you to be hired.
          </span>
        </span>
      </div>
    </header>
  );
};
