'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Hourglass, ShieldAlert } from 'lucide-react';
import {
  BusyError,
  OFFLINE,
  createCase,
  fetchHealth,
  getCase,
  reportToPlacementCell,
  streamInvestigation,
  submitAnswers,
} from '../api';
import { BottomNav } from './BottomNav';
import { ClaimsStrip } from './ClaimsStrip';
import { EvidenceReport } from './EvidenceReport';
import { Header, type AppTab } from './Header';
import { InstallPrompt } from './InstallPrompt';
import { InvestigationTheater } from './InvestigationTheater';
import { OfferScanner } from './OfferScanner';
import { PlacementPortal } from './PlacementPortal';
import { SafetyGuide } from './SafetyGuide';
import type {
  AnswersPayload,
  CaseView,
  EvidenceItem,
  HealthResponse,
  PlanEvent,
  RecentCaseItem,
  ReportData,
  ReportStatus,
  VerdictType,
} from '../types';

const RECENT_KEY = 'hireproof_recent_cases';

function loadRecentCases(): RecentCaseItem[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as RecentCaseItem[]) : [];
  } catch {
    return [];
  }
}

function saveRecentCase(entry: RecentCaseItem) {
  const prev = loadRecentCases().filter((i) => i.id !== entry.id);
  const next = [entry, ...prev].slice(0, 6);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The server finishes a scan even if this device disconnects, so fetch the saved result.
 * Returns a case without a report when the server restarted and the scan must begin again.
 */
async function waitForSavedReport(id: string, signal: AbortSignal): Promise<CaseView | null> {
  for (let i = 0; i < 150 && !signal.aborted; i += 1) {
    try {
      const saved = await getCase(id);
      if (saved.report || saved.running === false) return saved;
    } catch {
      // offline for a moment: keep trying
    }
    await wait(2000);
  }
  return null;
}

export function HireProofApp() {
  const [activeTab, setActiveTab] = useState<AppTab>('scanner');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);

  // Scanner inputs
  const [offerText, setOfferText] = useState('');
  const [offerFile, setOfferFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Active investigation / report state
  const [caseData, setCaseData] = useState<CaseView | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [plans, setPlans] = useState<PlanEvent[]>([]);
  const [activeCheck, setActiveCheck] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [report, setReport] = useState<ReportData | null>(null);
  const [showTraceAfterReport, setShowTraceAfterReport] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);

  // Portal report submission state for current case
  const [reportSubmission, setReportSubmission] = useState<{
    report_id: number;
    status: ReportStatus;
  } | null>(null);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const [recentCases, setRecentCases] = useState<RecentCaseItem[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  // Browser storage does not exist on the server, so read it after the page loads
  useEffect(() => setRecentCases(loadRecentCases()), []);

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);

  // Check the server on load, and keep trying while it is starting or offline
  useEffect(() => {
    let mounted = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = () => fetchHealth()
      .then((h) => {
        if (mounted) {
          setHealth(h);
          setHealthError(false);
        }
      })
      .catch(() => {
        if (!mounted) return;
        setHealthError(true);
        timer = setTimeout(poll, 10_000);
      });
    poll();
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, []);

  const syncCaseUrl = (id: string | null) => {
    const url = new URL(window.location.href);
    if (id) {
      url.searchParams.set('case', id);
    } else {
      url.searchParams.delete('case');
    }
    window.history.replaceState({}, '', url.toString());
  };

  const resetToScanner = useCallback(() => {
    abortRef.current?.abort();
    setCaseData(null);
    setIsStreaming(false);
    setPlans([]);
    setActiveCheck(null);
    setEvidence([]);
    setReport(null);
    setStreamError(null);
    setFormError(null);
    setReportSubmission(null);
    setReportError(null);
    setShowTraceAfterReport(false);
    syncCaseUrl(null);
  }, []);

  const runStream = useCallback(
    async (c: CaseView, initialEvidence: EvidenceItem[] = [], isRetry = false): Promise<void> => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setIsStreaming(true);
      setIsWaiting(false);
      setStreamError(null);
      setPlans([]);
      setActiveCheck(null);
      setEvidence(initialEvidence);
      setReport(null);
      let finished = false;

      try {
        await streamInvestigation(
          c.id,
          {
            onWaiting: () => setIsWaiting(true),
            onPlan: (plan) => {
              setIsWaiting(false);
              setPlans((prev) => [...prev, plan]);
              setActiveCheck(plan.next);
            },
            onEvidence: (ev) => {
              setEvidence((prev) => [...prev, ev]);
            },
            onReport: (rep) => {
              finished = true;
              const { type: _type, ...reportBody } = rep;
              setReport(reportBody);
              setActiveCheck(null);
              setIsStreaming(false);
              setRecentCases(
                saveRecentCase({
                  id: c.id,
                  company: c.claims.company,
                  role: c.claims.role,
                  verdict: reportBody.verdict as VerdictType,
                  created: c.created,
                })
              );
            },
            onError: (msg) => {
              finished = true;
              setStreamError(msg);
              setIsStreaming(false);
              setActiveCheck(null);
            },
          },
          ctrl.signal
        );
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        if (err instanceof BusyError) {
          finished = true;
          setStreamError(err.message);
        }
        // Disconnected, or this offer is already being checked: the block below picks up the result.
      }
      if (!finished && !ctrl.signal.aborted) {
        const saved = await waitForSavedReport(c.id, ctrl.signal);
        if (ctrl.signal.aborted) return;
        if (saved?.report) {
          setCaseData(saved);
          setEvidence(saved.evidence);
          setReport(saved.report);
          setRecentCases(
            saveRecentCase({
              id: saved.id,
              company: saved.claims.company,
              role: saved.claims.role,
              verdict: saved.verdict,
              created: saved.created,
            })
          );
        } else if (saved && !isRetry) {
          return runStream(saved, saved.evidence || [], true);
        } else {
          setStreamError('The connection was lost. Do not pay. Check your internet and scan again.');
        }
      }
      if (ctrl.signal.aborted) return;
      setIsStreaming(false);
      setActiveCheck(null);
    },
    []
  );

  const openSavedCase = useCallback(
    async (id: string) => {
      abortRef.current?.abort();
      setActiveTab('scanner');
      setFormError(null);
      setStreamError(null);
      setReportSubmission(null);
      setReportError(null);
      setShowTraceAfterReport(false);

      try {
        const loaded = await getCase(id);
        setCaseData(loaded);
        setEvidence(loaded.evidence || []);
        setReport(loaded.report || null);
        setPlans([]);
        setActiveCheck(null);
        syncCaseUrl(loaded.id);
        if (!loaded.report) {
          runStream(loaded, loaded.evidence || []);
        } else {
          setRecentCases(
            saveRecentCase({
              id: loaded.id,
              company: loaded.claims.company,
              role: loaded.claims.role,
              verdict: loaded.verdict,
              created: loaded.created,
            })
          );
        }
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Could not load that saved case.');
      }
    },
    [runStream]
  );

  // Restore ?case=<id> from URL on initial mount
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('case');
    if (id) {
      openSavedCase(id);
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [openSavedCase]);

  const handleStartInvestigation = async (overrideText?: string) => {
    const textToSend = overrideText ?? offerText;
    const fileToSend = overrideText ? null : offerFile;
    if (textToSend.trim().length < 15 && !fileToSend) {
      setFormError('Paste at least 15 characters or upload an offer PDF, screenshot, or QR code.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    setReportSubmission(null);
    setReportError(null);
    setShowTraceAfterReport(false);

    try {
      const created = await createCase(textToSend, fileToSend);
      setCaseData(created);
      syncCaseUrl(created.id);
      setRecentCases(
        saveRecentCase({
          id: created.id,
          company: created.claims.company,
          role: created.claims.role,
          verdict: null,
          created: created.created,
        })
      );
      setIsSubmitting(false);
      await runStream(created, []);
    } catch (err) {
      // The browser throws a TypeError when it cannot reach the server at all
      setFormError(err instanceof Error && !(err instanceof TypeError) ? err.message : OFFLINE);
      setIsSubmitting(false);
    }
  };

  const handleSubmitAnswers = async (answers: AnswersPayload) => {
    if (!caseData) return;
    setStreamError(null);
    try {
      const updated = await submitAnswers(caseData.id, answers);
      setCaseData(updated);
      setReport(null);
      setShowTraceAfterReport(false);
      await runStream(updated, updated.evidence || []);
    } catch (err) {
      setStreamError(err instanceof Error ? err.message : 'Could not update answers.');
    }
  };

  const handleReportToPortal = async () => {
    if (!caseData) return;
    setReportSubmitting(true);
    setReportError(null);
    try {
      const res = await reportToPlacementCell(caseData.id);
      setReportSubmission(res);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setReportSubmitting(false);
    }
  };

  const redactedCount = caseData
    ? (caseData.text.match(/\[REDACTED[^\]]*\]/g) || []).length
    : 0;

  return (
    <div className="flex min-h-screen flex-col bg-prism-canvas text-[#0F172A]">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        health={health}
        healthError={healthError}
        recentCases={recentCases}
        activeCaseId={caseData?.id ?? null}
        onSelectRecent={openSavedCase}
        onNewScan={resetToScanner}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'portal' && (
          <PlacementPortal
            portalEnabled={health?.portal ?? true}
            onOpenCase={openSavedCase}
          />
        )}

        {activeTab === 'guide' && <SafetyGuide />}

        {activeTab === 'scanner' && (
          <div className="space-y-6">
            {!caseData ? (
              <>
              <InstallPrompt />
              <OfferScanner
                outsideAi={{ azure: 'Microsoft Azure', openrouter: 'OpenRouter' }[health?.llm ?? ''] ?? null}
                text={offerText}
                onTextChange={setOfferText}
                file={offerFile}
                onFileChange={setOfferFile}
                isSubmitting={isSubmitting}
                error={formError}
                onSubmit={handleStartInvestigation}
                recentCases={recentCases}
                onSelectRecent={openSavedCase}
              />
              </>
            ) : (
              <div className="flex flex-col gap-6">
                {/* Extracted Claims Strip: after the verdict on phones, so the answer comes first */}
                <div className={report ? 'order-1 sm:order-none' : undefined}>
                  <ClaimsStrip claims={caseData.claims} redactedCount={redactedCount} />
                </div>

                {/* Stream Failure Banner */}
                {streamError && (
                  <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 shadow-xs">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
                    <span>{streamError}</span>
                  </div>
                )}

                {isStreaming && isWaiting && (
                  <div
                    role="status"
                    className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 shadow-xs"
                  >
                    <Hourglass className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>Other offers are being checked first. Yours will start soon. Do not pay yet.</span>
                  </div>
                )}

                {/* Live Investigation Theater (always visible while streaming) */}
                {(isStreaming || !report) && (
                  <InvestigationTheater
                    isStreaming={isStreaming}
                    plans={plans}
                    activeCheck={activeCheck}
                    evidence={evidence}
                  />
                )}

                {/* Final Report + Collapsible Investigation Trace */}
                {report && (
                  <>
                    <EvidenceReport
                      caseData={caseData}
                      report={report}
                      isReinvestigating={isStreaming}
                      reportSubmission={reportSubmission}
                      reportSubmitting={reportSubmitting}
                      reportError={reportError}
                      onSubmitAnswers={handleSubmitAnswers}
                      onReportToPortal={handleReportToPortal}
                      onNewScan={resetToScanner}
                    />

                    {/* Collapsible Agent Trace */}
                    <div className="order-2 pt-2 sm:order-none">
                      <button
                        type="button"
                        onClick={() => setShowTraceAfterReport((v) => !v)}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-sky-300 hover:text-sky-700"
                      >
                        {showTraceAfterReport ? (
                          <ChevronUp className="h-4 w-4 text-sky-600" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-sky-600" />
                        )}
                        <span>
                          {showTraceAfterReport
                            ? 'Hide Multi-Agent Investigation Trace'
                            : `View Multi-Agent Investigation Trace (${evidence.length} checks)`}
                        </span>
                      </button>

                      {showTraceAfterReport && (
                        <div className="mt-4">
                          <InvestigationTheater
                            isStreaming={false}
                            plans={plans}
                            activeCheck={null}
                            evidence={evidence}
                          />
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200/80 bg-white/70 py-5 pb-28 sm:pb-5 text-center text-xs text-slate-500 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
          <span>
            <strong className="text-slate-900">HireProof</strong> · FirstJob Firewall — Protect
            students before they pay.
          </span>
          <span>
            Emergency Cybercrime Helpline:{' '}
            <a href="tel:1930" className="font-mono font-bold text-rose-600 hover:underline">
              1930
            </a>{' '}
            ·{' '}
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-slate-600 hover:text-slate-900"
            >
              cybercrime.gov.in
            </a>
          </span>
        </div>
      </footer>

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
}

