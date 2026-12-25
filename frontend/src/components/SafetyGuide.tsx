import React from 'react';
import {
  ArrowRight,
  Bot,
  Building2,
  ExternalLink,
  FileSearch,
  Lock,
  Network,
  PhoneCall,
  Scale,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wallet,
} from 'lucide-react';

export const SafetyGuide: React.FC = () => {
  const pipeline = [
    {
      step: '01',
      title: 'Intake & Redaction',
      desc: 'OCR & UPI QR decoding run locally. Aadhaar, PAN & bank numbers are masked before AI sees anything.',
      accent: 'text-sky-700 border-sky-200 bg-sky-50',
    },
    {
      step: '02',
      title: 'LangGraph Supervisor',
      desc: 'Plans the next check from evidence gathered so far. Follows suspicious leads like lookalike domains first.',
      accent: 'text-indigo-700 border-indigo-200 bg-indigo-50',
    },
    {
      step: '03',
      title: '5 Specialist Agents',
      desc: 'Check money traps, official domains, RDAP age, DMARC, careers pages, urgency, and the campus scam graph.',
      accent: 'text-violet-700 border-violet-200 bg-violet-50',
    },
    {
      step: '04',
      title: 'Safety Floor in Code',
      desc: 'Hard rules + Skeptic review run in plain code. No prompt injection or AI opinion can mark a fee offer Safe.',
      accent: 'text-rose-700 border-rose-200 bg-rose-50',
    },
  ];

  const limits = [
    {
      q: 'Can you verify a UPI payee from a QR code alone?',
      a: 'No. The name field inside a QR code is set by whoever created it. We ask for the bank-verified name shown in your UPI app before the PIN screen.',
    },
    {
      q: 'Do you scrape LinkedIn profiles?',
      a: 'Never. We rely only on what the student shares and publicly accessible official company websites.',
    },
    {
      q: 'If a company is real, is the offer automatically safe?',
      a: 'No. Impersonating trusted companies is the primary tactic of job scammers. We verify whether the sender actually matches the real domain.',
    },
    {
      q: 'Can a scammer PDF trick the AI model?',
      a: 'Offer text is treated as untrusted data. Hard safety rules (fees, OTP, UPI PIN, cards, remote apps) execute in deterministic code and cannot be overridden.',
    },
    {
      q: 'How do you handle privacy & false accusations?',
      a: 'Uploads are discarded immediately after reading, sensitive numbers are redacted before AI calls, and placement reports require staff review with a Cleared path.',
    },
  ];

  return (
    <section className="mx-auto max-w-6xl space-y-8 animate-slide-up">
      <div className="space-y-3 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-700 shadow-xs">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Architecture, Safety Rules &amp; Honest Limits</span>
        </span>
        <h2 className="font-display text-3xl font-extrabold text-slate-900 sm:text-4xl">
          How HireProof Protects First-Time Job Seekers
        </h2>
        <p className="mx-auto max-w-2xl text-sm text-slate-600">
          Well-written scams look legitimate. Instead of scoring grammar, HireProof runs a
          transparent multi-agent investigation backed by deterministic safety rules.
        </p>
      </div>

      {/* Pipeline Steps */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {pipeline.map((p, idx) => (
          <div key={p.step} className="glass-panel relative rounded-3xl p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className={`rounded-lg border px-2 py-0.5 font-mono text-xs font-bold ${p.accent}`}>
                STEP {p.step}
              </span>
              {idx < pipeline.length - 1 && (
                <ArrowRight className="hidden h-4 w-4 text-slate-400 md:block" />
              )}
            </div>
            <h3 className="font-display text-sm font-bold text-slate-900">{p.title}</h3>
            <p className="text-xs leading-relaxed text-slate-600">{p.desc}</p>
          </div>
        ))}
      </div>

      {/* 5 Agents Breakdown */}
      <div className="glass-panel rounded-[28px] p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600">
            <Bot className="h-5 w-5" />
          </div>
          <h3 className="font-display text-lg font-extrabold text-slate-900">
            The Five Specialist Verification Agents
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: Wallet, name: 'Financial Scam Detection', iconBg: 'bg-rose-50 text-rose-600 border-rose-100', desc: 'Catches hiring fees, security/laptop deposits, OTP, UPI PIN, bank card CVV, money-mule language, paid-task traps, and remote-access apps.' },
            { icon: Building2, name: 'Company Verification', iconBg: 'bg-sky-50 text-sky-600 border-sky-100', desc: 'Cross-references Wikidata for the real official domain, detects lookalike spellings, checks RDAP domain age, and inspects careers pages.' },
            { icon: UserCheck, name: 'Recruiter Identity', iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-100', desc: 'Flags free webmail accounts (Gmail/Yahoo) claiming corporate HR and checks DNS DMARC anti-spoofing policies.' },
            { icon: FileSearch, name: 'Offer Authenticity', iconBg: 'bg-violet-50 text-violet-600 border-violet-100', desc: 'Spots high-pressure deadlines, "no interview" guarantees, WhatsApp/Telegram redirects, URL shorteners, and runs an advisory AI reader.' },
            { icon: Network, name: 'Threat Intelligence', iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100', desc: 'Queries the campus Scam Graph so a single reported UPI ID, phone number, email, or domain warns every future student automatically.' },
            { icon: Scale, name: 'Skeptic Reviewer', iconBg: 'bg-amber-50 text-amber-600 border-amber-100', desc: 'Challenges the final verdict by testing whether removing any single warning changes the decision—keeping confidence honest.' },
          ].map((a) => {
            const Icon = a.icon;
            return (
              <div key={a.name} className="glass-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-xl border ${a.iconBg}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <h4 className="font-display text-sm font-bold text-slate-900">{a.name}</h4>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">{a.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Document Hygiene & Emergency Kit */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-600">
              <Lock className="h-5 w-5" />
            </div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Safe Document Sharing Checklist
            </h3>
          </div>
          <ul className="space-y-2.5 text-xs leading-relaxed text-slate-700">
            <li>• Share Aadhaar, PAN, or bank passbook copies only <strong>after</strong> verifying the offer via the company&apos;s official domain.</li>
            <li>• Use a <strong>masked Aadhaar</strong> (hiding the first 8 digits) whenever full ID is not legally required.</li>
            <li>• Add a diagonal text watermark: <em>&ldquo;For [Company Name] Hiring Only — [Date]&rdquo;</em>.</li>
            <li>• Never install AnyDesk, TeamViewer, or QuickSupport for an interview or onboarding step.</li>
          </ul>
        </div>

        <div className="rounded-3xl border border-rose-300 bg-gradient-to-br from-rose-50 via-white to-orange-50/70 p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
              <PhoneCall className="h-5 w-5" />
            </div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Already Paid or Shared Sensitive Info?
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-slate-700">
            Speed matters most in the first hour. Use official Indian government portals directly:
          </p>
          <div className="flex flex-wrap gap-2.5 text-xs">
            <a
              href="tel:1930"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 font-bold text-white shadow-xs hover:bg-rose-700"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              <span>Call 1930</span>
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
              <span>Chakshu (Sanchar Saathi)</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Honest Limits */}
      <div className="glass-panel rounded-[28px] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-100 bg-amber-50 text-amber-600">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h3 className="font-display text-lg font-extrabold text-slate-900">
            Honest Limits &amp; Design Guarantees
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {limits.map((item) => (
            <div
              key={item.q}
              className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 space-y-1.5 shadow-xs"
            >
              <h4 className="text-xs font-bold text-slate-900">{item.q}</h4>
              <p className="text-xs leading-relaxed text-slate-600">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
