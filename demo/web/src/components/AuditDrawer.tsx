import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api";
import type { AuditEvent, AuditSummary } from "../types";
import { useToast } from "./Toast";

function detailText(d: Record<string, unknown>): string {
  const s = Object.entries(d)
    .map(([k, v]) => `${k} ${typeof v === "string" ? v : JSON.stringify(v)}`)
    .join(", ");
  return s.length > 120 ? `${s.slice(0, 119)}...` : s;
}

// Every override, urgent flag and reset is written down. The summary is the monthly check for gaps by language.
export default function AuditDrawer({ version }: { version: number }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [summary, setSummary] = useState<AuditSummary | null>(null);

  const load = useCallback(async () => {
    try {
      const [ev, sm] = await Promise.all([api.audit(), api.auditSummary()]);
      setEvents(ev.slice(0, 15));
      setSummary(sm);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not load the audit log.");
    }
  }, [toast]);

  useEffect(() => {
    if (open) void load();
  }, [open, version, load]);

  return (
    <details className="card drawer" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary>Audit log and monthly summary</summary>
      <div className="drawer-body">
        <h4>By patient language</h4>
        {summary && summary.by_language.length > 0 ? (
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Language</th>
                <th scope="col">Messages</th>
                <th scope="col">Nurse overrides</th>
                <th scope="col">Urgent flags</th>
              </tr>
            </thead>
            <tbody>
              {summary.by_language.map((r) => (
                <tr key={r.language}>
                  <th scope="row">{r.language}</th>
                  <td>{r.messages}</td>
                  <td>{r.overrides}</td>
                  <td>{r.urgent_flags}</td>
                </tr>
              ))}
              <tr className="total">
                <th scope="row">All</th>
                <td>{summary.totals.messages}</td>
                <td>{summary.totals.overrides}</td>
                <td>{summary.totals.urgent_flags}</td>
              </tr>
            </tbody>
          </table>
        ) : (
          <p className="muted small">No messages yet.</p>
        )}
        <p className="muted small">
          If overrides pile up in one language, that is the audit pointing at a gap in the model.
        </p>

        <h4>Latest events</h4>
        {events.length === 0 ? (
          <p className="muted small">Nothing has been logged yet.</p>
        ) : (
          <div className="scroll-x">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Event</th>
                  <th scope="col">Message</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev, i) => (
                  <tr key={`${ev.ts}-${i}`}>
                    <td className="nowrap">{new Date(ev.ts).toLocaleTimeString()}</td>
                    <td>{ev.event}</td>
                    <td className="nowrap">{ev.message_id ?? "-"}</td>
                    <td>{detailText(ev.details)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p>
          <a className="link" href="/api/audit.csv" download>
            Download the audit log as CSV
          </a>
        </p>
      </div>
    </details>
  );
}
