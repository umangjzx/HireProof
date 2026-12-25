import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Bot,
  ClipboardPaste,
  Cpu,
  FileImage,
  FileText,
  Lock,
  QrCode,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { OFFER_SAMPLES } from '../data/samples';
import type { RecentCaseItem } from '../types';

interface OfferScannerProps {
  text: string;
  onTextChange: (val: string) => void;
  file: File | null;
  onFileChange: (file: File | null) => void;
  isSubmitting: boolean;
  error: string | null;
  onSubmit: (overrideText?: string) => void;
  recentCases: RecentCaseItem[];
  onSelectRecent: (id: string) => void;
  /** The AI is run by an outside company, so students must be told. */
  outsideAi: string | null;
}

const VERDICT_TEXT = { do_not_pay: 'Do Not Pay', verify: 'Verify', safe: 'Safe' };

const MAX_TEXT_LENGTH = 20000;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const OfferScanner: React.FC<OfferScannerProps> = ({
  text,
  onTextChange,
  file,
  onFileChange,
  isSubmitting,
  error,
  onSubmit,
  recentCases,
  onSelectRecent,
  outsideAi,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const validateAndPickFile = (picked: File | null) => {
    setFileError(null);
    if (!picked) {
      onFileChange(null);
      return;
    }
    if (picked.size > MAX_UPLOAD_BYTES) {
      setFileError('File exceeds the 10 MB limit. Upload a smaller PDF or screenshot.');
      return;
    }
    const isPdf = picked.type === 'application/pdf' || picked.name.toLowerCase().endsWith('.pdf');
    const isImage = picked.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(picked.name);
    if (!isPdf && !isImage) {
      setFileError('Please upload a PDF, PNG, JPG, or WEBP screenshot / QR code.');
      return;
    }
    onFileChange(picked);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    validateAndPickFile(dropped);
  };

  const handlePasteClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) onTextChange(clip.slice(0, MAX_TEXT_LENGTH));
      setPasteBlocked(!clip);
    } catch {
      setPasteBlocked(true);
    }
  };

  const canSubmit = !isSubmitting && (text.trim().length >= 15 || file !== null);

  return (
    <section className="relative mx-auto max-w-5xl space-y-6 sm:space-y-9">
      {/* Ambient Prism Glow Orbs behind Hero */}
      <div className="pointer-events-none absolute -top-12 left-8 h-56 w-56 rounded-full bg-sky-300/25 blur-3xl animate-float-slow" />
      <div className="pointer-events-none absolute -top-8 right-6 h-60 w-60 rounded-full bg-violet-300/22 blur-3xl" />

      {/* Hero Banner */}
      <div className="relative space-y-5 pt-2 text-center">
        <div className="hidden items-center gap-2 rounded-full border border-sky-200/90 sm:inline-flex bg-white/85 px-4 py-1.5 text-xs font-semibold text-sky-700 shadow-[0_8px_24px_-10px_rgba(14,165,233,0.45)] backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          <span>Multi-Agent Offer Firewall · Live Evidence Engine</span>
        </div>

        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
          Don&apos;t judge how the offer looks.{' '}
          <span className="block bg-gradient-to-r from-sky-600 via-indigo-600 to-emerald-500 bg-clip-text text-transparent sm:inline">
            Investigate the claim.
          </span>
        </h1>

        <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Paste a WhatsApp message, recruiter email, or drop an offer letter PDF, screenshot, or
          UPI QR code. HireProof checks the company, the sender and the money request before you
          pay or share your ID.
        </p>

        {/* Futuristic Capability Telemetry Pills */}
        <div className="hidden flex-wrap items-center justify-center gap-2.5 pt-1 text-xs sm:flex">
          {[
            { icon: Bot, label: '5 Specialist Agents', tone: 'text-sky-700 bg-sky-50/90 border-sky-200/80' },
            { icon: Cpu, label: 'Deterministic Safety Floor', tone: 'text-indigo-700 bg-indigo-50/90 border-indigo-200/80' },
            { icon: Lock, label: 'Auto PII Redaction', tone: 'text-emerald-700 bg-emerald-50/90 border-emerald-200/80' },
            { icon: QrCode, label: 'Local OCR & UPI QR', tone: 'text-violet-700 bg-violet-50/90 border-violet-200/80' },
          ].map((cap) => {
            const Icon = cap.icon;
            return (
              <span
                key={cap.label}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium shadow-xs ${cap.tone}`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{cap.label}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Main Futuristic Glass Intake Console */}
      <div className="glass-panel relative overflow-hidden rounded-[28px] p-5 sm:p-8">
        <div className="prism-top-edge pointer-events-none absolute inset-x-0 top-0 h-[2px]" />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 7 cols: Offer Text Input */}
          <div className="flex flex-col space-y-3 lg:col-span-7">
            <div className="flex items-center justify-between">
              <label
                htmlFor="offer-text-input"
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700"
              >
                <span className="h-2 w-2 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500" />
                <span>Offer Message, Email, or Details</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                >
                  <ClipboardPaste className="h-3.5 w-3.5 text-sky-600" />
                  <span>Paste</span>
                </button>
                {text && (
                  <button
                    type="button"
                    onClick={() => onTextChange('')}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-xs text-slate-500 shadow-xs transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    title="Clear text"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="relative flex-1">
              <textarea
                id="offer-text-input"
                value={text}
                maxLength={MAX_TEXT_LENGTH}
                onChange={(e) => onTextChange(e.target.value)}
                placeholder={`Paste the offer email, WhatsApp/Telegram forward, salary & fee details, or recruiter links here…\n\nExample: "Congratulations! Selected for Software Intern at Company X. Pay Rs 1,999 refundable deposit to hr@okaxis within 30 mins..."`}
                className="h-60 w-full resize-none rounded-2xl border border-slate-200/90 bg-slate-50/75 p-4 font-sans text-sm leading-relaxed text-slate-900 placeholder-slate-400 shadow-inner transition focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-sky-500/12"
              />
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  {pasteBlocked && !text
                    ? 'Could not read your clipboard. Press and hold in the box, then tap Paste.'
                    : text.trim().length > 0 && text.trim().length < 15 && !file
                    ? 'Enter at least 15 characters or upload a file'
                    : 'Include the sender email or links for better checks'}
                </span>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono font-medium text-slate-600">
                  {text.length.toLocaleString()} / {MAX_TEXT_LENGTH.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Right 5 cols: Dropzone + Privacy Shield */}
          <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
            <div className="space-y-3">
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                <span className="h-2 w-2 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
                <span>Upload PDF, Screenshot, or UPI QR</span>
              </span>

              <div
                onDragEnter={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                }}
                onDrop={handleDrop}
                onClick={() => !file && fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !file) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`group relative flex min-h-[172px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-4 text-center transition-all duration-200 ${
                  dragActive
                    ? 'border-sky-500 bg-sky-50/90 shadow-[0_0_0_4px_rgba(14,165,233,0.12)]'
                    : file
                      ? 'cursor-default border-emerald-400 bg-emerald-50/60'
                      : 'border-slate-300/90 bg-gradient-to-b from-white to-slate-50/90 hover:border-sky-400 hover:bg-sky-50/40'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => validateAndPickFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />

                {file ? (
                  <div className="flex w-full items-center gap-3 text-left">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="Uploaded offer preview"
                        className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover shadow-xs"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-600">
                        <FileText className="h-7 w-7" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900">{file.name}</p>
                      <p className="font-mono text-xs text-slate-500">
                        {(file.size / 1024).toFixed(1)} KB · OCR &amp; QR Ready
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                        className="mt-1 text-xs font-semibold text-sky-600 hover:underline"
                      >
                        Replace file
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onFileChange(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      aria-label="Remove uploaded file"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="mb-3 flex items-center gap-2 transition-transform duration-200 group-hover:scale-105">
                      <div className="rounded-xl border border-sky-100 bg-sky-50 p-2.5 text-sky-600 shadow-xs">
                        <Upload className="h-5 w-5" />
                      </div>
                      <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-2.5 text-indigo-600 shadow-xs">
                        <QrCode className="h-5 w-5" />
                      </div>
                      <div className="rounded-xl border border-violet-100 bg-violet-50 p-2.5 text-violet-600 shadow-xs">
                        <FileImage className="h-5 w-5" />
                      </div>
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      Drop offer PDF, screenshot, or QR code
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      PDF, PNG, JPG, WEBP up to 10 MB · Auto-OCR &amp; UPI QR decode
                    </p>
                  </>
                )}
              </div>

              {fileError && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{fileError}</span>
                </p>
              )}
            </div>

            {/* DPDP Privacy Shield Box */}
            <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-teal-50/60 p-3.5">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-600 shadow-xs">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </div>
                <div className="text-xs leading-relaxed text-slate-700">
                  <span className="font-bold text-slate-900">Privacy-first by design:</span>{' '}
                  Aadhaar, PAN, and bank numbers are automatically redacted before AI analysis.
                  Uploads are discarded immediately after reading.
                  {outsideAi && (
                    <span className="mt-1.5 block">
                      The rest of the offer text, including names and phone numbers, is sent to an outside AI service
                      ({outsideAi}) to be read.
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Footer Action Bar */}
        <div className="mt-6 flex flex-col gap-4 border-t border-slate-200/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-600">
            <span className="font-bold text-slate-800">Safety Floor in Code:</span> Fees, OTP,
            UPI PIN, card details &amp; remote-access apps trigger an instant{' '}
            <span className="rounded bg-rose-50 px-1.5 py-0.5 font-bold text-rose-600 ring-1 ring-rose-200">
              Do Not Pay
            </span>
          </div>

          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => onSubmit()}
            className={`inline-flex items-center justify-center gap-2.5 rounded-2xl px-7 py-3.5 font-display text-sm font-bold tracking-wide ${
              canSubmit
                ? 'btn-futuristic cursor-pointer text-white'
                : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
            }`}
          >
            <ScanSearch className={`h-4 w-4 ${isSubmitting ? 'animate-spin' : ''}`} />
            <span>{isSubmitting ? 'Starting Investigation…' : 'Investigate Offer'}</span>
          </button>
        </div>
      </div>

      {recentCases.length > 0 && (
        <div className="space-y-3 lg:hidden">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-600">
            Recent checks on this device
          </h2>
          <div className="glass-card divide-y divide-slate-200/70 overflow-hidden rounded-2xl">
            {recentCases.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectRecent(item.id)}
                className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-white"
              >
                <span className="truncate font-semibold text-slate-800">
                  {item.company || item.role || 'Offer'}
                </span>
                <span className="shrink-0 text-xs font-medium text-slate-600">
                  {item.verdict ? VERDICT_TEXT[item.verdict] : 'Not finished'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Demo Scenarios */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Try Realistic Demo Scenarios (1-Click Test)
          </h2>
          <span className="text-xs font-medium text-slate-500">
            Invented offers, real checks
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {OFFER_SAMPLES.map((sample) => {
            const cardAccent =
              sample.tone === 'danger'
                ? 'hover:border-rose-300 hover:shadow-[0_14px_30px_-14px_rgba(225,29,72,0.28)]'
                : sample.tone === 'amber'
                  ? 'hover:border-amber-300 hover:shadow-[0_14px_30px_-14px_rgba(217,119,6,0.26)]'
                  : 'hover:border-emerald-300 hover:shadow-[0_14px_30px_-14px_rgba(5,150,105,0.26)]';

            const badgeStyles =
              sample.tone === 'danger'
                ? 'border border-rose-200 bg-rose-50 text-rose-700'
                : sample.tone === 'amber'
                  ? 'border border-amber-200 bg-amber-50 text-amber-700'
                  : 'border border-emerald-200 bg-emerald-50 text-emerald-700';

            const scanBtn =
              sample.tone === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : sample.tone === 'amber'
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white';

            return (
              <div
                key={sample.id}
                className={`glass-card flex flex-col justify-between rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 ${cardAccent}`}
              >
                <div className="space-y-2">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badgeStyles}`}
                  >
                    {sample.badge}
                  </span>
                  <h3 className="font-display text-sm font-bold text-slate-900">{sample.label}</h3>
                  <p className="text-xs leading-relaxed text-slate-600">{sample.summary}</p>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => onTextChange(sample.text)}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      onTextChange(sample.text);
                      onFileChange(null);
                      onSubmit(sample.text);
                    }}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold shadow-xs transition disabled:opacity-50 ${scanBtn}`}
                  >
                    <span>Scan</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
