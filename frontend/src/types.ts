export type VerdictType = 'do_not_pay' | 'verify' | 'safe';
export type EvidenceLevel = 'red' | 'amber' | 'good' | 'unknown' | 'info';
export type AgentKey = 'financial' | 'company' | 'recruiter' | 'authenticity' | 'threat';
export type ReportStatus = 'new' | 'under_review' | 'confirmed_scam' | 'cleared';

export interface Claims {
  company: string | null;
  role: string | null;
  recruiter: string | null;
  salary: string | null;
  emails: string[];
  phones: string[];
  links: string[];
  upi: string[];
  qr_payees: string[];
  email_domains: string[];
  company_domains: string[];
  read_by: string;
}

export interface EvidenceItem {
  agent: AgentKey | string;
  check: string;
  level: EvidenceLevel;
  title: string;
  detail: string;
  source: string;
  url: string | null;
  quote: string | null;
  checked_at: string;
  data: Record<string, unknown>;
}

export interface FollowUpQuestion {
  key: 'company' | 'official_website' | 'sender_email' | 'payee_name' | string;
  ask: string;
}

export interface VerificationEmailDraft {
  to_hint: string;
  subject: string;
  body: string;
}

export interface AdvicePack {
  next_steps: string[];
  safe_reply: string;
  verification_email_draft: VerificationEmailDraft;
  questions_to_ask: string[];
  if_already_shared: string[];
}

export interface ReportData {
  verdict: VerdictType;
  label: string;
  confidence: {
    level: 'high' | 'medium' | 'low';
    settled: number;
    of: number;
  };
  skeptic: {
    holds_up: boolean;
    depends_on: string[];
    note: string;
  };
  red_flags: EvidenceItem[];
  supports: EvidenceItem[];
  could_not_check: EvidenceItem[];
  highlights: string[];
  official_domains: string[];
  questions: FollowUpQuestion[];
  advice: AdvicePack;
  disclaimer: string;
}

export interface CaseView {
  id: string;
  created: string;
  text: string;
  claims: Claims;
  answers: Record<string, string>;
  evidence: EvidenceItem[];
  report: ReportData | null;
  verdict: VerdictType | null;
  /** True while the server is checking this offer. */
  running?: boolean;
}

export interface PlanEvent {
  type: 'plan';
  next: string | null;
  by: 'rules' | 'ai';
  reason: string;
}

export interface EvidenceEvent extends EvidenceItem {
  type: 'evidence';
}

export interface ReportEvent extends ReportData {
  type: 'report';
}

export interface HealthResponse {
  ok: boolean;
  llm: string;
  portal: boolean;
}

export interface AnswersPayload {
  company?: string;
  official_website?: string;
  sender_email?: string;
  payee_name?: string;
}

export interface PortalReport {
  id: number;
  created: string;
  status: ReportStatus;
  case_id: string;
  verdict: VerdictType | null;
  company: string | null;
  role: string | null;
  text: string;
  red_flags: string[];
  indicators: { kind: string; value: string }[];
}

export interface PortalDashboard {
  offers_checked: number;
  verdicts: Record<VerdictType, number>;
  reports_by_status: Record<string, number>;
  top_techniques: { title: string; count: number }[];
  top_indicators: { kind: string; value: string; reports: number }[];
}

export interface RecentCaseItem {
  id: string;
  company: string | null;
  role: string | null;
  verdict: VerdictType | null;
  created: string;
}
