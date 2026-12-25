import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Eye,
  KeyRound,
  Lock,
  LogOut,
  Network,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
} from 'lucide-react';
import {
  fetchPortalDashboard,
  fetchPortalReports,
  updateReportStatus,
} from '../api';
import type { PortalDashboard, PortalReport, ReportStatus } from '../types';

interface PlacementPortalProps {
  portalEnabled: boolean;
  onOpenCase: (caseId: string) => void;
}

const SESSION_KEY = 'hireproof_staff_token';

const STATUS_META: Record<ReportStatus, { label: string; cls: string }> = {
  new: { label: 'New', cls: 'border-sky-200 bg-sky-50 text-sky-700' },
  under_review: { label: 'Under Review', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  confirmed_scam: { label: 'Confirmed Scam', cls: 'border-rose-200 bg-rose-50 text-rose-700' },
  cleared: { label: 'Cleared', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
};

const KIND_COLOR: Record<string, string> = {
  upi: 'border-amber-200 bg-amber-50 text-amber-800',
  domain: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  email: 'border-sky-200 bg-sky-50 text-sky-800',
  phone: 'border-rose-200 bg-rose-50 text-rose-800',
};

function VerdictDonut({ dashboard }: { dashboard: PortalDashboard }) {
  const { safe, verify, do_not_pay } = dashboard.verdicts;
  const total = safe + verify + do_not_pay;
  const r = 52;
  const circ = 2 * Math.PI * r;

  const segments =
    total === 0
      ? []
      : [
          { key: 'do_not_pay', label: 'Do Not Pay', count: do_not_pay, color: '#E11D48' },
          { key: 'verify', label: 'Verify', count: verify, color: '#F59E0B' },
          { key: 'safe', label: 'Safe', count: safe, color: '#10B981' },
        ];

  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-around">
      <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
        <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke="rgba(226,232,240,0.9)"
            strokeWidth="16"
          />
          {segments.map((seg) => {
            if (seg.count === 0) return null;
            const len = (seg.count / total) * circ;
            const curOffset = offset;
            offset += len;
            return (
              <circle
                key={seg.key}
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="16"
                strokeDasharray={`${len} ${circ}`}
                strokeDashoffset={-curOffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl font-extrabold text-slate-900">{total}</span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Scanned
          </span>
        </div>
      </div>

      <div className="w-full max-w-[210px] space-y-2.5 text-xs">
        {[
          { label: 'Do Not Pay', count: do_not_pay, dot: 'bg-rose-500' },
          { label: 'Verify Carefully', count: verify, dot: 'bg-amber-500' },
          { label: 'No Major Flags', count: safe, dot: 'bg-emerald-500' },
        ].map((row) => {
          const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
          return (
            <div key={row.label} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-medium text-slate-700">
                <span className={`h-2.5 w-2.5 rounded-full ${row.dot}`} />
                <span>{row.label}</span>
              </div>
              <span className="font-mono font-bold text-slate-900">
                {row.count} <span className="font-normal text-slate-400">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const PlacementPortal: React.FC<PlacementPortalProps> = ({
  portalEnabled,
  onOpenCase,
}) => {
  const [token, setToken] = useState<string>(() => sessionStorage.getItem(SESSION_KEY) || '');
  const [tokenInput, setTokenInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [dashboard, setDashboard] = useState<PortalDashboard | null>(null);
  const [reports, setReports] = useState<PortalReport[]>([]);
  const [statusFilter, setStatusFilter] = useState<ReportStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadData = useCallback(async (activeToken: string) => {
    setLoading(true);
    setAuthError(null);
    try {
      const [dash, reps] = await Promise.all([
        fetchPortalDashboard(activeToken),
        fetchPortalReports(activeToken),
      ]);
      setDashboard(dash);
      setReports(reps);
      sessionStorage.setItem(SESSION_KEY, activeToken);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to access portal.';
      setAuthError(msg);
      if (/staff access|401|503/i.test(msg)) {
        sessionStorage.removeItem(SESSION_KEY);
        setToken('');
        setDashboard(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadData(token);
    }
  }, [token, loadData]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) return;
    setToken(cleaned);
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setToken('');
    setTokenInput('');
    setDashboard(null);
    setReports([]);
    setAuthError(null);
  };

  const handleStatusChange = async (reportId: number, status: ReportStatus) => {
    if (!token) return;
    setUpdatingId(reportId);
    try {
      await updateReportStatus(token, reportId, status);
      await loadData(token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not update report status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (r.company || '').toLowerCase().includes(q) ||
        (r.role || '').toLowerCase().includes(q) ||
        r.text.toLowerCase().includes(q) ||
        r.indicators.some((i) => i.value.toLowerCase().includes(q)) ||
        r.red_flags.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [reports, statusFilter, searchQuery]);

  if (!token || !dashboard) {
    return (
      <section className="mx-auto max-w-lg py-10 animate-slide-up">
        <div className="glass-panel relative overflow-hidden rounded-[28px] p-7 sm:p-8 space-y-6">
          <div className="prism-top-edge pointer-events-none absolute inset-x-0 top-0 h-[2px]" />

          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-sky-50 text-indigo-600 shadow-xs">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                College Placement Cell Portal
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Staff access only · Threat Intelligence &amp; Scam Graph
              </p>
            </div>
          </div>

          {!portalEnabled && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-800">
              The backend reports <code className="font-mono font-bold">portal: false</code>. Set{' '}
              <code className="font-mono font-bold">STAFF_TOKEN</code> inside{' '}
              <code className="font-mono font-bold">backend/.env</code> and restart the API to
              unlock the placement portal.
            </div>
          )}

          <p className="text-sm leading-relaxed text-slate-600">
            Enter your placement cell staff bearer token to review student-submitted offers,
            inspect reported UPI IDs and domains, and confirm or clear scam graph indicators.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="staff-token"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600"
              >
                Staff Token
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="staff-token"
                  type="password"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Enter STAFF_TOKEN from backend/.env"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 font-mono text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/12"
                />
              </div>
            </div>

            {authError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !tokenInput.trim()}
              className="btn-futuristic flex w-full items-center justify-center gap-2 rounded-2xl py-3 font-display text-sm font-bold text-white disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Verifying Access…</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>Unlock Placement Portal</span>
                </>
              )}
            </button>
          </form>

          <p className="text-[11px] leading-relaxed text-slate-500">
            Privacy rule: Reported UPI IDs, emails, and phone numbers are visible to placement
            staff only and stay labeled as &ldquo;reported&rdquo; until reviewed.
          </p>
        </div>
      </section>
    );
  }

  const maxTechCount = Math.max(1, ...dashboard.top_techniques.map((t) => t.count));
  const pendingCount =
    (dashboard.reports_by_status.new || 0) + (dashboard.reports_by_status.under_review || 0);

  return (
    <section className="space-y-6 animate-slide-up">
      {/* Top Portal Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            College Placement Cell Console
          </span>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Threat Intelligence &amp; Scam Graph
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => loadData(token)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-sky-300 hover:text-sky-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-xs transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Lock Portal</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-5">
        {[
          { label: 'Offers Scanned', value: dashboard.offers_checked, icon: BarChart3, iconWrap: 'bg-sky-50 text-sky-600 border-sky-100' },
          { label: 'Do Not Pay', value: dashboard.verdicts.do_not_pay, icon: ShieldAlert, iconWrap: 'bg-rose-50 text-rose-600 border-rose-100' },
          { label: 'Verify Needed', value: dashboard.verdicts.verify, icon: AlertTriangle, iconWrap: 'bg-amber-50 text-amber-600 border-amber-100' },
          { label: 'Safe Verdicts', value: dashboard.verdicts.safe, icon: ShieldCheck, iconWrap: 'bg-emerald-50 text-emerald-600 border-emerald-100' },
          { label: 'Pending Triage', value: pendingCount, icon: SlidersHorizontal, iconWrap: 'bg-indigo-50 text-indigo-600 border-indigo-100' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="glass-card rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {kpi.label}
                </span>
                <div className={`flex h-8 w-8 items-center justify-center rounded-xl border ${kpi.iconWrap}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-slate-900">
                {kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="glass-panel rounded-3xl p-5 sm:p-6 lg:col-span-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-slate-900">Verdict Breakdown</h3>
          <VerdictDonut dashboard={dashboard} />
        </div>

        <div className="glass-panel rounded-3xl p-5 sm:p-6 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Most Common Scam Techniques
            </h3>
            <span className="text-xs text-slate-500">From blocked &amp; flagged offers</span>
          </div>

          {dashboard.top_techniques.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No flagged techniques recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {dashboard.top_techniques.map((tech) => (
                <div key={tech.title} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate pr-3 font-semibold text-slate-800">{tech.title}</span>
                    <span className="font-mono font-bold text-slate-600">{tech.count}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-500 via-orange-400 to-amber-400 transition-all duration-500"
                      style={{ width: `${Math.max(8, (tech.count / maxTechCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Campus Scam Graph Hot Indicators */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Network className="h-4.5 w-4.5 text-indigo-600" />
            <h3 className="font-display text-sm font-bold text-slate-900">
              Reported Scam Graph Indicators (Staff Only)
            </h3>
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Cleared reports are excluded from future student warnings
          </span>
        </div>

        {dashboard.top_indicators.length === 0 ? (
          <p className="py-4 text-xs text-slate-500">
            No active indicators reported yet. When students report suspicious offers, shared UPI
            IDs, domains, emails, and phones appear here.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {dashboard.top_indicators.map((ind) => (
              <div
                key={`${ind.kind}-${ind.value}`}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 font-mono text-xs shadow-xs ${
                  KIND_COLOR[ind.kind] || 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <span className="font-bold uppercase opacity-75">{ind.kind}</span>
                <span className="font-semibold text-slate-900">{ind.value}</span>
                <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold shadow-xs">
                  {ind.reports}×
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Report Triage Queue */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-display text-base font-extrabold text-slate-900">
            Student Report Queue ({filteredReports.length})
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search company, UPI, domain…"
                className="w-52 rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
              {(['all', 'new', 'under_review', 'confirmed_scam', 'cleared'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      statusFilter === st
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'all' ? 'All' : STATUS_META[st].label}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        {filteredReports.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 py-10 text-center text-xs text-slate-500">
            No matching student reports found.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredReports.map((rep) => {
              const isExpanded = expandedId === rep.id;
              const statusMeta = STATUS_META[rep.status];
              return (
                <div
                  key={rep.id}
                  className="rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-400">
                          #{rep.id}
                        </span>
                        <h4 className="font-display text-sm font-bold text-slate-900">
                          {rep.company || 'Unnamed Company'}{' '}
                          {rep.role ? (
                            <span className="font-normal text-slate-500">· {rep.role}</span>
                          ) : null}
                        </h4>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                        {rep.verdict && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-slate-600">
                            {rep.verdict.replace(/_/g, ' ')}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Submitted {new Date(rep.created).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenCase(rep.case_id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
                      >
                        <Eye className="h-3 w-3" />
                        <span>Full Case</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : rep.id)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                      >
                        {isExpanded ? 'Hide Text' : 'Preview'}
                      </button>
                    </div>
                  </div>

                  {(rep.indicators.length > 0 || rep.red_flags.length > 0) && (
                    <div className="flex flex-wrap gap-1.5">
                      {rep.indicators.map((i, idx) => (
                        <span
                          key={idx}
                          className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium ${
                            KIND_COLOR[i.kind] || 'border-slate-200 bg-slate-50 text-slate-700'
                          }`}
                        >
                          {i.kind}: {i.value}
                        </span>
                      ))}
                      {rep.red_flags.slice(0, 3).map((flag, idx) => (
                        <span
                          key={idx}
                          className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700"
                        >
                          {flag}
                        </span>
                      ))}
                    </div>
                  )}

                  {isExpanded && (
                    <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-800">
                      {rep.text}
                    </pre>
                  )}

                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                    <span className="text-[11px] font-medium text-slate-500">Set status:</span>
                    {(
                      [
                        { st: 'under_review', label: 'Mark Reviewing', icon: RefreshCw },
                        { st: 'confirmed_scam', label: 'Confirm Scam', icon: ShieldOff },
                        { st: 'cleared', label: 'Clear / False Alarm', icon: CheckCircle2 },
                      ] as const
                    ).map((btn) => {
                      const Icon = btn.icon;
                      const active = rep.status === btn.st;
                      return (
                        <button
                          key={btn.st}
                          type="button"
                          disabled={updatingId === rep.id || active}
                          onClick={() => handleStatusChange(rep.id, btn.st)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                            active
                              ? 'cursor-default border-slate-300 bg-slate-100 text-slate-400'
                              : btn.st === 'confirmed_scam'
                                ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : btn.st === 'cleared'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{btn.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
