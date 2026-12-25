import React from 'react';
import {
  AlertTriangle,
  Bot,
  Building2,
  CheckCircle2,
  CircleDashed,
  Cpu,
  FileSearch,
  HelpCircle,
  Loader2,
  Network,
  ShieldAlert,
  UserCheck,
  Wallet,
} from 'lucide-react';
import type { AgentKey, EvidenceItem, EvidenceLevel, PlanEvent } from '../types';

interface InvestigationTheaterProps {
  isStreaming: boolean;
  plans: PlanEvent[];
  activeCheck: string | null;
  evidence: EvidenceItem[];
}

const AGENTS: {
  key: AgentKey;
  name: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  checks: string[];
}[] = [
  {
    key: 'financial',
    name: 'Financial Scam',
    subtitle: 'Fees, OTP, PIN, UPI, ID docs',
    icon: Wallet,
    iconColor: 'text-rose-600 bg-rose-50 border-rose-100',
    checks: ['financial.money'],
  },
  {
    key: 'company',
    name: 'Company Intel',
    subtitle: 'Wikidata, domain match, RDAP, careers',
    icon: Building2,
    iconColor: 'text-sky-600 bg-sky-50 border-sky-100',
    checks: [
      'company.official_site',
      'company.domain_match',
      'company.domain_age',
      'company.careers_page',
    ],
  },
  {
    key: 'recruiter',
    name: 'Recruiter Identity',
    subtitle: 'Free mail, DMARC anti-spoof, channel',
    icon: UserCheck,
    iconColor: 'text-indigo-600 bg-indigo-50 border-indigo-100',
    checks: ['recruiter.identity'],
  },
  {
    key: 'authenticity',
    name: 'Offer Authenticity',
    subtitle: 'Urgency, task traps, shorteners, AI',
    icon: FileSearch,
    iconColor: 'text-violet-600 bg-violet-50 border-violet-100',
    checks: ['authenticity.consistency', 'authenticity.ai_opinion'],
  },
  {
    key: 'threat',
    name: 'Threat Intel',
    subtitle: 'Campus scam graph cross-match',
    icon: Network,
    iconColor: 'text-emerald-600 bg-emerald-50 border-emerald-100',
    checks: ['threat.scam_graph'],
  },
];

const LEVEL_PRIORITY: Record<EvidenceLevel, number> = {
  red: 5,
  amber: 4,
  unknown: 3,
  good: 2,
  info: 1,
};

function worstLevel(items: EvidenceItem[]): EvidenceLevel | null {
  if (items.length === 0) return null;
  return items.reduce((worst, cur) =>
    LEVEL_PRIORITY[cur.level] > LEVEL_PRIORITY[worst.level] ? cur : worst
  ).level;
}

const LEVEL_BADGE: Record<EvidenceLevel, { label: string; cls: string }> = {
  red: { label: 'Danger', cls: 'border-rose-200 bg-rose-50 text-rose-700' },
  amber: { label: 'Caution', cls: 'border-amber-200 bg-amber-50 text-amber-700' },
  good: { label: 'Verified', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  unknown: { label: 'Unchecked', cls: 'border-slate-200 bg-slate-100 text-slate-600' },
  info: { label: 'Info', cls: 'border-sky-200 bg-sky-50 text-sky-700' },
};

export const InvestigationTheater: React.FC<InvestigationTheaterProps> = ({
  isStreaming,
  plans,
  activeCheck,
  evidence,
}) => {
  const activeAgent = activeCheck ? activeCheck.split('.')[0] : null;
  const latestPlan = plans[plans.length - 1];
  const hasEarlyRed = evidence.some((e) => e.level === 'red');

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Early Red Alert while still streaming */}
      {isStreaming && hasEarlyRed && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-300 bg-gradient-to-r from-rose-50 to-orange-50 px-4 py-3 text-sm text-rose-900 shadow-[0_10px_28px_-12px_rgba(225,29,72,0.35)]">
          <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600 animate-pulse" />
          <div>
            <span className="font-bold">Critical Warning Detected Early:</span> Do not pay or
            share OTP/PIN. Finishing remaining verification checks…
          </div>
        </div>
      )}

      {/* Supervisor Neural Control Deck */}
      <div className="glass-panel relative overflow-hidden rounded-[28px] p-5 sm:p-7">
        <div className="prism-top-edge pointer-events-none absolute inset-x-0 top-0 h-[2px]" />

        {isStreaming && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-sky-400/18 via-indigo-400/8 to-transparent animate-scan-beam" />
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div
              className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border shadow-xs ${
                isStreaming
                  ? 'border-sky-300 bg-gradient-to-br from-sky-50 to-indigo-50 text-sky-600'
                  : 'border-emerald-300 bg-gradient-to-br from-emerald-50 to-teal-50 text-emerald-600'
              }`}
            >
              {isStreaming && (
                <span className="absolute inset-0 rounded-2xl border-2 border-sky-400/70 animate-pulse-ring" />
              )}
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-extrabold text-slate-900 sm:text-lg">
                  {isStreaming ? 'Supervisor Agent Investigating…' : 'Investigation Trace Complete'}
                </h2>
                {latestPlan && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-700">
                    <Cpu className="h-3 w-3" />
                    <span>{latestPlan.by === 'ai' ? 'AI Planner' : 'Rule Planner'}</span>
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                {latestPlan?.reason || 'Initializing specialist agent pipeline…'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 font-mono text-xs text-slate-600">
            <span className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-xs">
              Findings: <strong className="text-slate-900">{evidence.length}</strong>
            </span>
            <span className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-xs">
              Steps: <strong className="text-slate-900">{plans.length}</strong>
            </span>
          </div>
        </div>

        {/* Live Animated Neural Signal Bus */}
        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isStreaming
                ? 'w-full animate-signal-bar'
                : 'w-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500'
            }`}
          />
        </div>

        {/* 5 Specialist Agents Grid */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {AGENTS.map((agent) => {
            const Icon = agent.icon;
            const items = evidence.filter((e) => e.agent === agent.key);
            const isRunning = isStreaming && activeAgent === agent.key;
            const worst = worstLevel(items);

            let cardStyle = 'border-slate-200/80 bg-white/75';
            if (isRunning) {
              cardStyle =
                'border-sky-400 bg-white shadow-[0_12px_28px_-10px_rgba(14,165,233,0.45)] ring-2 ring-sky-400/25';
            } else if (worst === 'red') {
              cardStyle = 'border-rose-300 bg-rose-50/70';
            } else if (worst === 'amber') {
              cardStyle = 'border-amber-300 bg-amber-50/70';
            } else if (worst === 'good') {
              cardStyle = 'border-emerald-300 bg-emerald-50/70';
            } else if (items.length > 0) {
              cardStyle = 'border-slate-200 bg-white';
            }

            return (
              <div
                key={agent.key}
                className={`relative rounded-2xl border p-3.5 transition-all duration-300 ${cardStyle}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${agent.iconColor}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>

                  {isRunning ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>Active</span>
                    </span>
                  ) : worst ? (
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${LEVEL_BADGE[worst].cls}`}
                    >
                      {LEVEL_BADGE[worst].label}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
                      <CircleDashed className="h-3 w-3" />
                      <span>{isStreaming ? 'Queued' : 'Skipped'}</span>
                    </span>
                  )}
                </div>

                <h3 className="mt-3 font-display text-xs font-bold text-slate-900">{agent.name}</h3>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{agent.subtitle}</p>

                {items.length > 0 && (
                  <p className="mt-2.5 truncate font-mono text-[10px] font-medium text-slate-600">
                    {items.length} check{items.length > 1 ? 's' : ''} logged
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Live Evidence Stream Feed */}
        {evidence.length > 0 && (
          <div className="mt-6 space-y-2.5 border-t border-slate-200/80 pt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Live Evidence Stream
            </h3>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {evidence.map((item, idx) => {
                const badge = LEVEL_BADGE[item.level];
                const Icon =
                  item.level === 'red'
                    ? ShieldAlert
                    : item.level === 'amber'
                      ? AlertTriangle
                      : item.level === 'good'
                        ? CheckCircle2
                        : HelpCircle;

                return (
                  <div
                    key={`${item.check}-${idx}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-white/95 px-3.5 py-2.5 text-xs shadow-xs animate-slide-up"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          item.level === 'red'
                            ? 'text-rose-600'
                            : item.level === 'amber'
                              ? 'text-amber-600'
                              : item.level === 'good'
                                ? 'text-emerald-600'
                                : 'text-slate-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{item.title}</p>
                        {item.detail && (
                          <p className="mt-0.5 text-[11px] text-slate-600">{item.detail}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] text-slate-600 sm:inline">
                        {item.source}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
