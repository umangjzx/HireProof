import type {
  AnswersPayload,
  CaseView,
  EvidenceEvent,
  HealthResponse,
  PlanEvent,
  PortalDashboard,
  PortalReport,
  ReportEvent,
  ReportStatus,
} from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, '') ?? '';

export const OFFLINE = 'HireProof cannot be reached right now. Do not pay. Check your internet and try again in a minute.';

/** The server is limiting use. Waiting for a saved result will not help. */
export class BusyError extends Error {}

async function parseError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.detail === 'string') return body.detail;
    if (Array.isArray(body?.detail) && body.detail[0]?.msg) return body.detail[0].msg;
    if (typeof body?.message === 'string') return body.message;
  } catch {
    // fallback below
  }
  return res.status >= 500 ? OFFLINE : `Request failed (${res.status})`;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function createCase(text: string, file: File | null): Promise<CaseView> {
  const form = new FormData();
  form.append('text', text);
  if (file) {
    form.append('file', file);
  }
  const res = await fetch(`${API_BASE}/api/cases`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function getCase(caseId: string): Promise<CaseView> {
  const res = await fetch(`${API_BASE}/api/cases/${encodeURIComponent(caseId)}`);
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function submitAnswers(caseId: string, answers: AnswersPayload): Promise<CaseView> {
  const res = await fetch(`${API_BASE}/api/cases/${encodeURIComponent(caseId)}/answers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(answers),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function reportToPlacementCell(
  caseId: string
): Promise<{ report_id: number; status: ReportStatus }> {
  const res = await fetch(`${API_BASE}/api/cases/${encodeURIComponent(caseId)}/report`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export interface InvestigateHandlers {
  onPlan: (event: PlanEvent) => void;
  onEvidence: (event: EvidenceEvent) => void;
  onReport: (event: ReportEvent) => void;
  onError: (message: string) => void;
  /** Other offers are being checked first. */
  onWaiting: () => void;
}

/**
 * Streams Server-Sent Events from POST /api/cases/{id}/investigate.
 */
export async function streamInvestigation(
  caseId: string,
  handlers: InvestigateHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/cases/${encodeURIComponent(caseId)}/investigate`, {
    method: 'POST',
    headers: { Accept: 'text/event-stream' },
    signal,
  });

  if (!res.ok) {
    const message = await parseError(res);
    throw res.status === 429 || res.status === 503 ? new BusyError(message) : new Error(message);
  }
  if (!res.body) {
    throw new Error('Streaming is not supported in this browser.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchBlock = (block: string) => {
    const lines = block.split(/\r?\n/);
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) return;
    const raw = dataLines.join('\n');
    try {
      const payload = JSON.parse(raw);
      if (eventName === 'plan' || payload.type === 'plan') {
        handlers.onPlan(payload as PlanEvent);
      } else if (eventName === 'evidence' || payload.type === 'evidence') {
        handlers.onEvidence(payload as EvidenceEvent);
      } else if (eventName === 'report' || payload.type === 'report') {
        handlers.onReport(payload as ReportEvent);
      } else if (eventName === 'waiting') {
        handlers.onWaiting();
      } else if (eventName === 'failed') {
        handlers.onError(payload?.message || 'Investigation failed unexpectedly.');
      }
    } catch {
      // Ignore malformed keepalive chunks
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.search(/\r?\n\r?\n/);
    while (sepIndex !== -1) {
      const block = buffer.slice(0, sepIndex).trim();
      const match = buffer.slice(sepIndex).match(/^\r?\n\r?\n/);
      buffer = buffer.slice(sepIndex + (match ? match[0].length : 2));
      if (block) dispatchBlock(block);
      sepIndex = buffer.search(/\r?\n\r?\n/);
    }
  }

  if (buffer.trim()) {
    dispatchBlock(buffer.trim());
  }
}

export async function fetchPortalDashboard(token: string): Promise<PortalDashboard> {
  const res = await fetch(`${API_BASE}/api/portal/dashboard`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function fetchPortalReports(
  token: string,
  status?: ReportStatus
): Promise<PortalReport[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  const res = await fetch(`${API_BASE}/api/portal/reports${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function updateReportStatus(
  token: string,
  reportId: number,
  status: ReportStatus
): Promise<{ id: number; status: ReportStatus }> {
  const res = await fetch(`${API_BASE}/api/portal/reports/${reportId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}
