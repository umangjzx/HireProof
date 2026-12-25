import React from 'react';
import {
  AtSign,
  BadgeIndianRupee,
  Briefcase,
  Building,
  Globe,
  Link2,
  Phone,
  QrCode,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { Claims } from '../types';

interface ClaimsStripProps {
  claims: Claims;
  redactedCount?: number;
}

export const ClaimsStrip: React.FC<ClaimsStripProps> = ({ claims, redactedCount = 0 }) => {
  const chips: {
    label: string;
    value: string;
    icon: React.ReactNode;
    iconBg: string;
  }[] = [
    {
      label: 'Claimed Company',
      value: claims.company || 'Not specified',
      icon: <Building className="h-4 w-4 text-sky-600" />,
      iconBg: 'bg-sky-50 border-sky-100',
    },
    {
      label: 'Role',
      value: claims.role || 'Not specified',
      icon: <Briefcase className="h-4 w-4 text-indigo-600" />,
      iconBg: 'bg-indigo-50 border-indigo-100',
    },
    {
      label: 'Pay / Stipend',
      value: claims.salary || 'Not mentioned',
      icon: <BadgeIndianRupee className="h-4 w-4 text-emerald-600" />,
      iconBg: 'bg-emerald-50 border-emerald-100',
    },
    {
      label: 'Recruiter',
      value: claims.recruiter || 'Unnamed',
      icon: <UserCheck className="h-4 w-4 text-violet-600" />,
      iconBg: 'bg-violet-50 border-violet-100',
    },
  ];

  return (
    <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Extracted Offer Claims
          </span>
          <span className="rounded-full border border-slate-200 bg-slate-100/90 px-2.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
            via {claims.read_by}
          </span>
        </div>

        {redactedCount > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              {redactedCount} sensitive ID{redactedCount > 1 ? 's' : ''} redacted
            </span>
          </span>
        )}
      </div>

      {/* Top 4 structured fields */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {chips.map((c) => (
          <div
            key={c.label}
            className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/90 px-3.5 py-2.5 shadow-xs"
          >
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${c.iconBg}`}>
              {c.icon}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {c.label}
              </p>
              <p className="truncate text-xs font-bold text-slate-900 sm:text-sm">{c.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Contact / Network Indicators */}
      {(claims.emails.length > 0 ||
        claims.upi.length > 0 ||
        claims.company_domains.length > 0 ||
        claims.phones.length > 0 ||
        claims.links.length > 0) && (
        <div className="flex flex-wrap gap-2 pt-1">
          {claims.upi.map((u) => (
            <span
              key={u}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-xs font-medium text-amber-800"
            >
              <QrCode className="h-3.5 w-3.5 text-amber-600" />
              <span>UPI: {u}</span>
            </span>
          ))}
          {claims.emails.map((e) => (
            <span
              key={e}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50/90 px-2.5 py-1 font-mono text-xs font-medium text-sky-800"
            >
              <AtSign className="h-3.5 w-3.5 text-sky-600" />
              <span>{e}</span>
            </span>
          ))}
          {claims.company_domains.map((d) => (
            <span
              key={d}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/90 px-2.5 py-1 font-mono text-xs font-medium text-indigo-800"
            >
              <Globe className="h-3.5 w-3.5 text-indigo-600" />
              <span>{d}</span>
            </span>
          ))}
          {claims.phones.map((p) => (
            <span
              key={p}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-medium text-slate-700"
            >
              <Phone className="h-3.5 w-3.5 text-slate-500" />
              <span>{p}</span>
            </span>
          ))}
          {claims.links.map((l) => (
            <span
              key={l}
              className="inline-flex max-w-xs items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-600"
              title={l}
            >
              <Link2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{l}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
