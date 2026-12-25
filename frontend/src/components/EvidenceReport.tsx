import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flag,
  HelpCircle,
  Info,
  LifeBuoy,
  Mail,
  MessageSquareWarning,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Smartphone,
} from 'lucide-react';
import type {
  AnswersPayload,
  CaseView,
  EvidenceItem,
  ReportData,
  ReportStatus,
  VerdictType,
} from '../types';
import { HighlightedOffer } from './HighlightedOffer';

interface EvidenceReportProps {
  caseData: CaseView;
  report: ReportData;
  isReinvestigating: boolean;
  reportSubmission: { report_id: number; status: ReportStatus } | null;
  reportSubmitting: boolean;
  reportError: string | null;
  onSubmitAnswers: (answers: AnswersPayload) => void;
  onReportToPortal: () => void;
  onNewScan: () => void;
}

const VERDICT_THEME: Record<
  VerdictType,
  {
    title: string;
    subtitle: string;
    border: string;
    bg: string;
    badge: string;
    glow: string;
    bar: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  do_not_pay: {
    title: 'DO NOT PAY',
    subtitle: 'Strong signs of fraud or a dangerous request were found.',
    border: 'border-rose-300',
    bg: 'bg-gradient-to-br from-rose-50 via-white to-orange-50/70',
    badge: 'border-rose-200 bg-rose-100/90 text-rose-700',
    glow: 'shadow-[0_24px_56px_-18px_rgba(225,29,72,0.28)]',
    bar: 'bg-gradient-to-r from-rose-500 to-orange-500',
    icon: ShieldAlert,
  },
  verify: {
    title: 'VERIFY BEFORE ACTING',
    subtitle: 'Evidence is missing or something in this offer is inconsistent.',
    border: 'border-amber-300',
    bg: 'bg-gradient-to-br from-amber-50 via-white to-yellow-50/70',
    badge: 'border-amber-200 bg-amber-100/90 text-amber-800',
    glow: 'shadow-[0_24px_56px_-18px_rgba(217,119,6,0.24)]',
    bar: 'bg-gradient-to-r from-amber-400 to-orange-400',
    icon: ShieldQuestion,
  },
  safe: {
    title: 'NO MAJOR RED FLAGS',
    subtitle: 'Independent checks found no scam signals. Still confirm before sharing IDs.',
    border: 'border-emerald-300',
    bg: 'bg-gradient-to-br from-emerald-50 via-white to-sky-50/70',
    badge: 'border-emerald-200 bg-emerald-100/90 text-emerald-800',
    glow: 'shadow-[0_24px_56px_-18px_rgba(5,150,105,0.24)]',
    bar: 'bg-gradient-to-r from-emerald-500 to-teal-500',
    icon: ShieldCheck,
  },
};

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600" />
          <span className="text-emerald-700">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5 text-sky-600" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

export const EvidenceReport: React.FC<EvidenceReportProps> = ({
  caseData,
  report,
  isReinvestigating,
  reportSubmission,
  reportSubmitting,
  reportError,
  onSubmitAnswers,
  onReportToPortal,
  onNewScan,
}) => {
  const [activeEvidenceTab, setActiveEvidenceTab] = useState<'red_flags' | 'supports' | 'unknown'>(
    report.red_flags.length > 0 ? 'red_flags' : 'supports'
  );
  const [selectedQuote, setSelectedQuote] = useState<string | null>(null);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [showEmergency, setShowEmergency] = useState(report.verdict === 'do_not_pay');

  const theme = VERDICT_THEME[report.verdict];
  const VerdictIcon = theme.icon;

  const displayedEvidence: EvidenceItem[] =
    activeEvidenceTab === 'red_flags'
      ? report.red_flags
      : activeEvidenceTab === 'supports'
        ? report.supports
        : report.could_not_check;

  const handleAnswerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: AnswersPayload = {};
    for (const q of report.questions) {
      const val = answerDrafts[q.key]?.trim();
      if (val) {
        (payload as Record<string, string>)[q.key] = val;
      }
    }
    if (Object.keys(payload).length === 0) return;
    onSubmitAnswers(payload);
  };

  const incidentSummary = `HireProof Incident Evidence Pack
Case ID: ${caseData.id}
Verdict: ${report.label} (${report.confidence.level} confidence, ${report.confidence.settled}/${report.confidence.of} checks)
Company Claimed: ${caseData.claims.company || 'Unknown'}
Role: ${caseData.claims.role || 'Unknown'}
UPI IDs: ${caseData.claims.upi.join(', ') || 'None'}
Emails: ${caseData.claims.emails.join(', ') || 'None'}
Phones: ${caseData.claims.phones.join(', ') || 'None'}
Domains: ${caseData.claims.company_domains.join(', ') || 'None'}

Red Flags Found:
${report.red_flags.map((f) => `- [${f.level.toUpperCase()}] ${f.title}${f.quote ? ` ("${f.quote}")` : ''}`).join('\n') || '- None'}

Redacted Offer Excerpt:
${caseData.text.slice(0, 800)}`;

  const mailtoHref = `mailto:?subject=${encodeURIComponent(
    report.advice.verification_email_draft.subject
  )}&body=${encodeURIComponent(report.advice.verification_email_draft.body)}`;

  const shareUrl = `${window.location.origin}${window.location.pathname}?case=${caseData.id}`;

  return (
    <div className="space-y-6 animate-slide-up">
      {/* 1. HERO VERDICT CARD */}
      <div
        className={`relative overflow-hidden rounded-[28px] border p-6 sm:p-8 ${theme.border} ${theme.bg} ${theme.glow}`}
      >
        <div className={`pointer-events-none absolute inset-x-0 top-0 h-1 ${theme.bar}`} />

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider ${theme.badge}`}
              >
                <VerdictIcon className="h-4 w-4" />
                <span>Verdict · {report.label}</span>
              </span>

              {report.official_domains.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white/90 px-3 py-1 font-mono text-xs font-semibold text-sky-700 shadow-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Official site: {report.official_domains[0]}</span>
                </span>
              )}
            </div>

            <div>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                {theme.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 sm:text-base">
                {theme.subtitle}
              </p>
            </div>

            {/* Confidence Bar & Skeptic Note */}
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold uppercase tracking-wider text-slate-500">
                    Evidence Confidence
                  </span>
                  <span className="font-mono font-bold uppercase text-slate-900">
                    {report.confidence.level}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                  {Array.from({ length: report.confidence.of }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-2 rounded-full transition-all ${
                        i < report.confidence.settled
                          ? report.verdict === 'do_not_pay'
                            ? 'bg-rose-500'
                            : report.verdict === 'verify'
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  {report.confidence.settled} of {report.confidence.of} areas could be checked.
                  {report.verdict === 'do_not_pay' && report.confidence.level === 'high'
                    ? ' One dangerous request is enough for this verdict.'
                    : ''}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-slate-500">
                    <Scale className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Skeptic Check</span>
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                      report.skeptic.holds_up
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {report.skeptic.holds_up ? 'Holds Up' : 'Single-Signal'}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  {report.skeptic.note}
                </p>
              </div>
            </div>
          </div>

          {/* Right: Case Actions */}
          <div className="flex flex-col gap-2.5 sm:flex-row lg:min-w-[244px] lg:flex-col">
            {reportSubmission ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/95 px-4 py-3 text-xs text-emerald-900 shadow-xs">
                <div className="flex items-center gap-2 font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Reported to Placement Cell</span>
                </div>
                <p className="mt-1 text-emerald-800/80">
                  Report #{reportSubmission.report_id} ({reportSubmission.status}) linked into the
                  campus scam graph.
                </p>
              </div>
            ) : (
              <button
                type="button"
                disabled={reportSubmitting}
                onClick={onReportToPortal}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold transition disabled:opacity-50 sm:text-sm ${
                  report.verdict === 'do_not_pay'
                    ? 'bg-rose-600 text-white shadow-[0_10px_24px_-8px_rgba(225,29,72,0.5)] hover:bg-rose-700'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Flag className="h-4 w-4" />
                <span>
                  {reportSubmitting ? 'Submitting Report…' : 'Report to Placement Cell'}
                </span>
              </button>
            )}

            {reportError && <p className="text-xs font-medium text-rose-600">{reportError}</p>}

            <CopyButton text={shareUrl} label="Copy Case Link" />

            <button
              type="button"
              onClick={onNewScan}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Scan Another Offer</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. INTERACTIVE FOLLOW-UP QUESTIONS (PROOF LOOP) */}
      {report.questions.length > 0 && (
        <form
          onSubmit={handleAnswerSubmit}
          className="glass-panel relative overflow-hidden rounded-[26px] border border-sky-300/80 p-5 sm:p-6 space-y-4"
        >
          <div className="prism-top-edge pointer-events-none absolute inset-x-0 top-0 h-[2px]" />
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-700">
              <HelpCircle className="h-4 w-4" />
              <span>Follow-Up Proof Needed</span>
            </span>
            <h3 className="mt-1 font-display text-base font-extrabold text-slate-900 sm:text-lg">
              Answer what you know to re-run affected checks
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {report.questions.map((q) => {
              const draftVal = answerDrafts[q.key] ?? '';
              const isPayee = q.key === 'payee_name';
              const claimedCompany = caseData.claims.company;
              const looksMismatched =
                isPayee &&
                draftVal.trim().length > 2 &&
                claimedCompany &&
                !draftVal.toLowerCase().includes(claimedCompany.toLowerCase().split(' ')[0]);

              return (
                <div
                  key={q.key}
                  className={`space-y-2.5 rounded-2xl border bg-white/95 p-4 shadow-xs ${
                    isPayee ? 'border-amber-300 sm:col-span-2' : 'border-slate-200'
                  }`}
                >
                  <label
                    htmlFor={`q-${q.key}`}
                    className="block text-xs font-semibold leading-relaxed text-slate-800 sm:text-sm"
                  >
                    {q.ask}
                  </label>
                  <input
                    id={`q-${q.key}`}
                    type={q.key === 'sender_email' ? 'email' : 'text'}
                    value={draftVal}
                    onChange={(e) =>
                      setAnswerDrafts((prev) => ({ ...prev, [q.key]: e.target.value }))
                    }
                    placeholder={
                      q.key === 'payee_name'
                        ? 'e.g. Rajesh Kumar Sharma (from UPI app pre-PIN screen)'
                        : q.key === 'official_website'
                          ? 'e.g. https://company.com'
                          : q.key === 'sender_email'
                            ? 'e.g. hr@company.com'
                            : 'Enter company name'
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-sky-500/12"
                  />

                  {isPayee && (
                    <div
                      className={`mt-2 flex items-start gap-3 rounded-xl border p-3 text-xs ${
                        looksMismatched
                          ? 'border-rose-200 bg-rose-50 text-rose-900'
                          : 'border-amber-200 bg-amber-50 text-amber-900'
                      }`}
                    >
                      <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        {looksMismatched ? (
                          <span>
                            <strong className="font-bold">Pause Screen Warning:</strong> You would
                            be sending money to <strong className="underline">{draftVal}</strong>,
                            not <strong>{claimedCompany}</strong>. Never enter your PIN to test.
                          </span>
                        ) : (
                          <span>
                            A UPI QR code&apos;s embedded name can be faked. Check the bank-verified
                            payee name shown in your UPI app <em>before</em> the PIN screen.
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={
                isReinvestigating ||
                !report.questions.some((q) => (answerDrafts[q.key] ?? '').trim().length > 0)
              }
              className="btn-futuristic inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              <RefreshCw className={`h-4 w-4 ${isReinvestigating ? 'animate-spin' : ''}`} />
              <span>
                {isReinvestigating ? 'Re-running Checks…' : 'Update Proof & Re-Investigate'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* 3. SPLIT WORKBENCH: EVIDENCE LIST + HIGHLIGHTED OFFER TEXT */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-slate-100/85 p-1.5 shadow-inner">
            <button
              type="button"
              onClick={() => setActiveEvidenceTab('red_flags')}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
                activeEvidenceTab === 'red_flags'
                  ? 'bg-white text-rose-700 shadow-xs ring-1 ring-rose-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Red Flags ({report.red_flags.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveEvidenceTab('supports')}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
                activeEvidenceTab === 'supports'
                  ? 'bg-white text-emerald-700 shadow-xs ring-1 ring-emerald-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Verified &amp; Info ({report.supports.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveEvidenceTab('unknown')}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
                activeEvidenceTab === 'unknown'
                  ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-300'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Unchecked ({report.could_not_check.length})
            </button>
          </div>

          <div className="space-y-3">
            {displayedEvidence.length === 0 ? (
              <div className="glass-card rounded-2xl p-6 text-center text-sm text-slate-500">
                No items in this category.
              </div>
            ) : (
              displayedEvidence.map((item, idx) => {
                const isSelected = Boolean(item.quote && selectedQuote === item.quote);
                const levelBorder =
                  item.level === 'red'
                    ? 'border-rose-200 bg-white'
                    : item.level === 'amber'
                      ? 'border-amber-200 bg-white'
                      : item.level === 'good'
                        ? 'border-emerald-200 bg-white'
                        : 'border-slate-200 bg-white';

                const Icon =
                  item.level === 'red'
                    ? ShieldAlert
                    : item.level === 'amber'
                      ? AlertTriangle
                      : item.level === 'good'
                        ? CheckCircle2
                        : item.level === 'info'
                          ? Info
                          : HelpCircle;

                const iconWrap =
                  item.level === 'red'
                    ? 'bg-rose-50 text-rose-600 border-rose-100'
                    : item.level === 'amber'
                      ? 'bg-amber-50 text-amber-600 border-amber-100'
                      : item.level === 'good'
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                        : item.level === 'info'
                          ? 'bg-sky-50 text-sky-600 border-sky-100'
                          : 'bg-slate-100 text-slate-500 border-slate-200';

                return (
                  <div
                    key={`${item.check}-${idx}`}
                    className={`rounded-2xl border p-4 shadow-xs transition-all hover:shadow-md ${levelBorder} ${
                      isSelected ? 'ring-2 ring-sky-400' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${iconWrap}`}>
                          <Icon className="h-4.5 w-4.5" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-display text-sm font-bold text-slate-900">
                            {item.title}
                          </h4>
                          {item.detail && (
                            <p className="text-xs leading-relaxed text-slate-600">{item.detail}</p>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                        {item.source}
                      </span>
                    </div>

                    {(item.quote || item.url) && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                        {item.quote ? (
                          <button
                            type="button"
                            onClick={() => setSelectedQuote(isSelected ? null : item.quote!)}
                            className="max-w-full truncate rounded-lg bg-slate-100 px-2.5 py-1 text-left font-mono text-[11px] font-medium text-slate-700 transition hover:bg-sky-50 hover:text-sky-700"
                            title="Highlight quote in offer text"
                          >
                            &ldquo;{item.quote}&rdquo;
                          </button>
                        ) : (
                          <span />
                        )}

                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
                          >
                            <span>Source</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <HighlightedOffer
            text={caseData.text}
            redFlags={report.red_flags}
            selectedQuote={selectedQuote}
            onSelectQuote={setSelectedQuote}
          />
        </div>
      </div>

      {/* 4. AI SAFETY ASSISTANT & ACTION CENTER */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-extrabold text-slate-900">
            Safety Assistant &amp; Next Steps
          </h3>
          <button
            type="button"
            onClick={() => setShowEmergency((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-700 shadow-xs transition hover:bg-rose-100"
          >
            <LifeBuoy className="h-3.5 w-3.5" />
            <span>Already paid or shared info?</span>
          </button>
        </div>

        {/* Emergency Response Pack */}
        {showEmergency && (
          <div className="rounded-[26px] border border-rose-300 bg-gradient-to-br from-rose-50 via-white to-orange-50/70 p-5 sm:p-6 space-y-4 shadow-[0_18px_40px_-20px_rgba(225,29,72,0.3)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
                  <PhoneCall className="h-4.5 w-4.5" />
                </div>
                <h4 className="font-display text-base font-extrabold text-slate-900">
                  Immediate Cybercrime Recovery Kit (India)
                </h4>
              </div>
              <CopyButton text={incidentSummary} label="Copy Evidence Pack" />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {report.advice.if_already_shared.map((step, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200/80 bg-white/90 p-3 text-xs leading-relaxed text-slate-800 shadow-xs"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-100 font-mono text-[11px] font-bold text-rose-700">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
              <a
                href="tel:1930"
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 font-bold text-white shadow-xs transition hover:bg-rose-700"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span>Call 1930 Helpline</span>
              </a>
              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-800 shadow-xs hover:border-slate-300"
              >
                <span>cybercrime.gov.in</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://sancharsaathi.gov.in/sfc/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-800 shadow-xs hover:border-slate-300"
              >
                <span>Report on Chakshu</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Card 1: Next Steps + Questions */}
          <div className="glass-panel rounded-3xl p-5 space-y-4">
            <h4 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
              <ArrowRight className="h-4 w-4 text-emerald-600" />
              <span>Recommended Next Steps</span>
            </h4>
            <ul className="space-y-2.5 text-xs leading-relaxed text-slate-700">
              {report.advice.next_steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-mono text-[10px] font-bold text-emerald-700">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ul>

            <div className="border-t border-slate-200/80 pt-3">
              <h5 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Questions to Ask the Recruiter
              </h5>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {report.advice.questions_to_ask.map((q, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-bold text-sky-600">•</span>
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Card 2: Safe Reply */}
          <div className="glass-panel flex flex-col justify-between rounded-3xl p-5 space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                  <MessageSquareWarning className="h-4 w-4 text-amber-600" />
                  <span>Safe Reply</span>
                </h4>
                <CopyButton text={report.advice.safe_reply} label="Copy" />
              </div>
              <p className="rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5 text-xs leading-relaxed text-slate-800">
                {report.advice.safe_reply}
              </p>
            </div>
            <p className="text-[11px] text-slate-500">
              Sets clear boundaries without escalating. Legitimate recruiters gladly respond from a
              company domain.
            </p>
          </div>

          {/* Card 3: Ask the Real Company */}
          <div className="glass-panel flex flex-col justify-between rounded-3xl p-5 space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                  <Mail className="h-4 w-4 text-sky-600" />
                  <span>Ask the Real Company</span>
                </h4>
                <CopyButton
                  text={`Subject: ${report.advice.verification_email_draft.subject}\n\n${report.advice.verification_email_draft.body}`}
                  label="Copy"
                />
              </div>
              <p className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-[11px] font-semibold text-sky-800">
                {report.advice.verification_email_draft.to_hint}
              </p>
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5 text-xs leading-relaxed text-slate-700">
                <p className="font-bold text-slate-900">
                  Subject: {report.advice.verification_email_draft.subject}
                </p>
                <p className="whitespace-pre-wrap">{report.advice.verification_email_draft.body}</p>
              </div>
            </div>

            <a
              href={mailtoHref}
              className="btn-futuristic inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Open in Mail App</span>
            </a>
          </div>
        </div>
      </div>

      {/* Honest Disclaimer */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/70 px-4 py-3 text-center text-xs font-medium text-slate-500">
        {report.disclaimer}
      </div>
    </div>
  );
};
