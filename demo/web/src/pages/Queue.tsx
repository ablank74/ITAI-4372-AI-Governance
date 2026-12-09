import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "../api";
import AuditDrawer from "../components/AuditDrawer";
import IntakeBox from "../components/IntakeBox";
import LevelBadge from "../components/LevelBadge";
import QueueDetail from "../components/QueueDetail";
import { useToast } from "../components/Toast";
import type { Item, PatientSummary } from "../types";
import { relTime, snippet } from "../util";

interface Props {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

function Row({ item, selected, onClick }: { item: Item; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" className={selected ? "row selected" : "row"} aria-pressed={selected} onClick={onClick}>
      <span className="badges">
        {item.ranking_applied ? <LevelBadge level={item.effective_level} /> : <span className="badge lvl-none">Not ranked</span>}
        {item.urgent_flag && <span className="badge b-flag">Patient flagged urgent</span>}
        {item.human_only && <span className="badge b-human">Human read requested</span>}
        {item.ranking_applied && item.score.read_first && !item.overridden && <span className="badge b-read">Read first</span>}
      </span>
      <span className="row-text">{snippet(item.text)}</span>
      <span className="muted small">
        {item.source === "phone" ? "Phone intake" : "Patient portal"}, {relTime(item.created_at)}
      </span>
    </button>
  );
}

export default function Queue({ selectedId, onSelect }: Props) {
  const toast = useToast();
  const [items, setItems] = useState<Item[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [finished, setFinished] = useState(false);
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [version, setVersion] = useState(0);
  const failed = useRef(false);
  const detailRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.queue(finished ? "done" : "open");
      setItems(data);
      setLoaded(true);
      failed.current = false;
    } catch (e) {
      // Only complain once, not on every poll.
      if (!failed.current) toast.error(e instanceof ApiError ? e.message : "Could not load the queue.");
      failed.current = true;
    }
  }, [finished, toast]);

  useEffect(() => {
    void load();
    const t = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(t);
  }, [load]);

  useEffect(() => {
    api.patients().then(setPatients).catch(() => undefined);
  }, []);

  const selected = items.find((i) => i.id === selectedId) ?? null;

  // Keep something selected once the list has loaded, including after a message is marked as read.
  useEffect(() => {
    if (loaded && !selected && items.length > 0) onSelect(items[0].id);
  }, [loaded, selected, items, onSelect]);

  const changed = useCallback(() => {
    setVersion((v) => v + 1);
    void load();
  }, [load]);

  const pick = (id: string) => {
    onSelect(id);
    if (window.innerWidth < 900) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const reset = async () => {
    try {
      await api.reset();
      toast.info("Demo messages loaded.");
      onSelect(null);
      setFinished(false);
      changed();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not load the demo messages.");
    }
  };

  const groups: { label: string; rows: Item[] }[] = [];
  for (const it of items) {
    const last = groups[groups.length - 1];
    if (last && last.label === it.bucket_label) last.rows.push(it);
    else groups.push({ label: it.bucket_label, rows: [it] });
  }

  return (
    <div className="queue-layout">
      <div className="list-col">
        <IntakeBox
          patients={patients}
          onAdded={(id) => {
            setFinished(false);
            onSelect(id);
            changed();
          }}
        />
        <div className="list-tools">
          <label className="check">
            <input type="checkbox" checked={finished} onChange={(e) => setFinished(e.target.checked)} />
            Show finished
          </label>
          <button type="button" className="btn btn-small" onClick={() => void reset()} title="Replace the queue with the synthetic demo messages">
            Load demo messages
          </button>
        </div>

        {!loaded ? (
          <p className="muted">Loading the queue...</p>
        ) : items.length === 0 ? (
          <div className="card empty">
            <strong>{finished ? "No finished messages yet" : "The queue is empty"}</strong>
            <p className="muted small">
              {finished
                ? "Messages show up here after a nurse marks them as read."
                : "Send a message from the patient portal, add a phone note, or load the demo messages."}
            </p>
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h3 className="group-head">
                {g.label} <span className="count">{g.rows.length}</span>
              </h3>
              {g.rows.map((it) => (
                <Row key={it.id} item={it} selected={it.id === selectedId} onClick={() => pick(it.id)} />
              ))}
            </section>
          ))
        )}
      </div>

      <div className="detail-col" ref={detailRef}>
        {selected ? (
          <QueueDetail item={selected} readOnly={finished} onChanged={changed} />
        ) : (
          <div className="card empty">
            <strong>Pick a message</strong>
            <p className="muted small">The model result, the explanation and the chart show up here.</p>
          </div>
        )}
        <AuditDrawer version={version} />
      </div>
    </div>
  );
}
