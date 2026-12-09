import type {
  About,
  AuditEvent,
  AuditSummary,
  Example,
  Health,
  Item,
  Level,
  NewMessage,
  PatientSummary,
  Score,
  StressKind,
  StressResult,
} from "./types";

// Thrown for any non-2xx answer. The message is the "detail" text the API sent, so a toast can show it.
export class ApiError extends Error {}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    throw new ApiError("Could not reach the server. Is the API container running?");
  }
  if (!res.ok) {
    let detail = res.statusText || "Request failed";
    try {
      const body = await res.json();
      if (body && typeof body.detail === "string") detail = body.detail;
      else if (body && Array.isArray(body.detail)) {
        detail = body.detail.map((d: { msg?: string }) => d.msg ?? "invalid input").join("; ");
      }
    } catch {
      // body was not JSON, keep the status text
    }
    throw new ApiError(detail);
  }
  return (await res.json()) as T;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  health: () => request<Health>("/api/health"),
  about: () => request<About>("/api/about"),
  examples: () => request<Example[]>("/api/examples"),
  patients: () => request<PatientSummary[]>("/api/patients"),
  score: (text: string) => post<Score>("/api/score", { text }),
  stress: (text: string, kind: StressKind) => post<StressResult>("/api/stress", { text, kind }),
  createMessage: (msg: NewMessage) => post<Item>("/api/messages", msg),
  queue: (status: "open" | "done") => request<Item[]>(`/api/queue?status=${status}`),
  override: (id: string, level: Level, reason: string, nurse: string) =>
    post<Item>(`/api/queue/${encodeURIComponent(id)}/override`, { level, reason, nurse }),
  resolve: (id: string) => post<Item>(`/api/queue/${encodeURIComponent(id)}/resolve`),
  reset: () => post<{ ok: true }>("/api/reset"),
  audit: () => request<AuditEvent[]>("/api/audit"),
  auditSummary: () => request<AuditSummary>("/api/audit/summary"),
};
