import React, { useMemo } from 'react';
import { FileText, ShieldCheck } from 'lucide-react';
import type { EvidenceItem, EvidenceLevel } from '../types';

interface HighlightedOfferProps {
  text: string;
  redFlags: EvidenceItem[];
  selectedQuote: string | null;
  onSelectQuote: (quote: string | null) => void;
}

interface TextSegment {
  text: string;
  level?: EvidenceLevel;
  quote?: string;
  isRedacted?: boolean;
}

const REDACTION_REGEX = /(\[REDACTED[^\]]*\])/g;

function splitRedactions(segment: TextSegment): TextSegment[] {
  if (segment.level) return [segment];
  const parts = segment.text.split(REDACTION_REGEX);
  return parts
    .filter((p) => p.length > 0)
    .map((p) =>
      p.startsWith('[REDACTED') && p.endsWith(']')
        ? { text: p, isRedacted: true }
        : { text: p }
    );
}

export const HighlightedOffer: React.FC<HighlightedOfferProps> = ({
  text,
  redFlags,
  selectedQuote,
  onSelectQuote,
}) => {
  const segments = useMemo(() => {
    const quoteMap = new Map<string, EvidenceLevel>();
    for (const flag of redFlags) {
      if (!flag.quote) continue;
      const existing = quoteMap.get(flag.quote);
      if (!existing || (existing === 'amber' && flag.level === 'red')) {
        quoteMap.set(flag.quote, flag.level);
      }
    }

    const quotes = Array.from(quoteMap.keys()).sort((a, b) => b.length - a.length);
    if (quotes.length === 0) {
      return splitRedactions({ text });
    }

    const matches: { start: number; end: number; quote: string; level: EvidenceLevel }[] = [];
    const lowerText = text.toLowerCase();

    for (const quote of quotes) {
      const idx = lowerText.indexOf(quote.toLowerCase());
      if (idx === -1) continue;
      const end = idx + quote.length;
      const overlaps = matches.some((m) => idx < m.end && end > m.start);
      if (!overlaps) {
        matches.push({ start: idx, end, quote, level: quoteMap.get(quote)! });
      }
    }

    matches.sort((a, b) => a.start - b.start);

    const out: TextSegment[] = [];
    let cursor = 0;
    for (const m of matches) {
      if (m.start > cursor) {
        out.push(...splitRedactions({ text: text.slice(cursor, m.start) }));
      }
      out.push({
        text: text.slice(m.start, m.end),
        level: m.level,
        quote: m.quote,
      });
      cursor = m.end;
    }
    if (cursor < text.length) {
      out.push(...splitRedactions({ text: text.slice(cursor) }));
    }
    return out;
  }, [text, redFlags]);

  const highlightCount = redFlags.filter((f) => Boolean(f.quote)).length;

  return (
    <div className="glass-panel flex flex-col rounded-3xl p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600 border border-sky-100">
            <FileText className="h-4 w-4" />
          </div>
          <h3 className="font-display text-sm font-bold text-slate-900">
            Scanned Offer Text
          </h3>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
          {highlightCount > 0 ? (
            <span>Click highlight to inspect flag</span>
          ) : (
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Redacted copy</span>
            </span>
          )}
        </div>
      </div>

      <div className="max-h-[430px] overflow-y-auto rounded-2xl border border-slate-200/90 bg-slate-50/75 p-4 font-sans text-xs leading-6 text-slate-800 whitespace-pre-wrap shadow-inner sm:text-sm sm:leading-7">
        {segments.map((seg, i) => {
          if (seg.isRedacted) {
            return (
              <span
                key={i}
                className="mx-0.5 inline-flex items-center rounded-md border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700"
                title="Sensitive personal data automatically masked before AI analysis"
              >
                {seg.text}
              </span>
            );
          }

          if (seg.level && seg.quote) {
            const isSelected = selectedQuote === seg.quote;
            const style =
              seg.level === 'red'
                ? isSelected
                  ? 'bg-rose-200 text-rose-950 ring-2 ring-rose-500 shadow-xs'
                  : 'bg-rose-100/90 text-rose-950 border-b-2 border-rose-500 hover:bg-rose-200/85'
                : isSelected
                  ? 'bg-amber-200 text-amber-950 ring-2 ring-amber-500 shadow-xs'
                  : 'bg-amber-100/95 text-amber-950 border-b-2 border-amber-500 hover:bg-amber-200/85';

            return (
              <mark
                key={i}
                onClick={() => onSelectQuote(isSelected ? null : seg.quote!)}
                className={`cursor-pointer rounded px-1 py-0.5 transition-all ${style}`}
              >
                {seg.text}
              </mark>
            );
          }

          return <React.Fragment key={i}>{seg.text}</React.Fragment>;
        })}
      </div>
    </div>
  );
};
