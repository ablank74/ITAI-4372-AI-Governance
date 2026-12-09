import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import type { Item, Level } from "../types";
import { LEVEL_LABEL, relTime } from "../util";
import ChartPanel from "./ChartPanel";
import LevelBadge from "./LevelBadge";
import ScoreCard from "./ScoreCard";
import TermBars from "./TermBars";
import { useToast } from "./Toast";

interface Props {
  item: Item;
  readOnly: boolean;
  onChanged: () => void;
}

const CHOICES: { level: Level; label: string }[] = [
  { level: "emergent", label: "Re-rank: Emergent" },
  { level: "same_day", label: "Re-rank: Same-day" },
  { level: "routine", label: "Re-rank: Routine" },
];

export default function QueueDetail({ item, readOnly, onChanged }: Props) {
  const toast = useToast();
  const [pending, setPending] = useState<Level | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  // A different message was selected, so drop any half-finished re-rank.
  useEffect(() => {
    setPending(null);
    setReason("");
  }, [item.id]);

  const run = async (fn: () => Promise<unknown>, okText: string) => {
    setBusy(true);
    try {
      await fn();
      toast.info(okText);
      setPending(null);
      setReason("");
      onChanged();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    if (!pending) return;
    if (!reason.trim()) {
      toast.error("Please write a reason. It goes in the audit log.");
      return;
    }
    void run(() => api.override(item.id, pending, reason.trim(), "demo nurse"), `Re-ranked to ${LEVEL_LABEL[pending]}.`);
  };

  const patientLine = item.chart ? `${item.chart.name}, ${item.chart.age}, prefers ${item.chart.language}` : "Patient not identified";

  return (
    <div className="detail">
      <div className="card">
        <div className="detail-top">
          <div className="badges">
            {item.ranking_applied ? <LevelBadge level={item.effective_level} /> : <span className="badge lvl-none">Not ranked</span>}
            {item.urgent_flag && <span className="badge b-flag">Patient flagged urgent</span>}
            {item.human_only && <span className="badge b-human">Human read requested</span>}
            {item.ranking_applied && item.score.read_first && !item.overridden && <span className="badge b-read">Read first</span>}
            {item.overridden && <span className="badge b-over">Changed by nurse</span>}
          </div>
          <span className="muted small">
            {item.source === "phone" ? "Phone intake" : "Patient portal"}, {relTime(item.created_at)}
          </span>
        </div>
        <p className="muted small">{patientLine}</p>
        <blockquote className="message">{item.text}</blockquote>
        {item.overridden && (
          <p className="note-line">
            The model said {LEVEL_LABEL[item.model_level]}. A nurse set it to {LEVEL_LABEL[item.effective_level]}.
          </p>
        )}

        {!readOnly && item.status === "open" && (
          <div className="actions">
            <div className="btn-row">
              {CHOICES.map((c) => (
                <button
                  key={c.level}
                  type="button"
                  className="btn"
                  disabled={busy || c.level === item.effective_level}
                  aria-pressed={pending === c.level}
                  onClick={() => setPending(c.level)}
                >
                  {c.label}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void run(() => api.resolve(item.id), "Marked as read.")}
              >
                Mark as read
              </button>
            </div>
            {pending && (
              <form
                className="reason-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  confirm();
                }}
              >
                <label htmlFor="reason">Why move this to {LEVEL_LABEL[pending]}? (required)</label>
                <div className="btn-row">
                  <input
                    id="reason"
                    className="input grow"
                    value={reason}
                    maxLength={300}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="For example: history of heart disease in the chart"
                    autoFocus
                  />
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    Confirm
                  </button>
                  <button type="button" className="btn" onClick={() => setPending(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
        {item.status === "done" && <p className="muted small">This message was marked as read.</p>}
      </div>

      {item.ranking_applied ? (
        <>
          <ScoreCard score={item.score} title="Model result" />
          <section className="card" aria-label="Explanation">
            <h3 className="card-title">Why the model ranked it this way</h3>
            <TermBars terms={item.score.terms} />
          </section>
        </>
      ) : (
        <div className="card calm">
          <h3 className="card-title">Model result</h3>
          <p>Patient asked for a human-only read. The model score is hidden.</p>
        </div>
      )}

      <ChartPanel chart={item.chart} />
    </div>
  );
}
