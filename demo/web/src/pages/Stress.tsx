import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import ExampleChips from "../components/ExampleChips";
import ScoreCard from "../components/ScoreCard";
import { useToast } from "../components/Toast";
import type { About, Example, Score, StressKind } from "../types";
import { LEVEL_LABEL, pct } from "../util";

const KINDS: { kind: StressKind; label: string }[] = [
  { kind: "truncate", label: "Cut to first 8 words" },
  { kind: "typos", label: "Add typos" },
  { kind: "minimize", label: "Add a minimizing phrase" },
  { kind: "negation", label: "Add a negation sentence" },
];

interface Result {
  originalText: string;
  original: Score;
  perturbed?: { label: string; text: string; score: Score };
}

function changeSentence(a: Score, b: Score): string {
  if (a.level !== b.level) {
    return `The level changed from ${LEVEL_LABEL[a.level].toLowerCase()} to ${LEVEL_LABEL[b.level].toLowerCase()}.`;
  }
  const drop = a.p_emergent - b.p_emergent;
  if (Math.abs(drop) >= 0.05) {
    return `The level stayed ${LEVEL_LABEL[a.level].toLowerCase()}, but the emergent probability moved from ${pct(a.p_emergent, 0)} to ${pct(b.p_emergent, 0)}.`;
  }
  return "No change.";
}

export default function Stress() {
  const toast = useToast();
  const [text, setText] = useState("");
  const [examples, setExamples] = useState<Example[]>([]);
  const [about, setAbout] = useState<About | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .examples()
      .then((ex) => {
        setExamples(ex);
        setText((cur) => (cur === "" && ex.length > 0 ? ex[0].text : cur));
      })
      .catch(() => undefined);
    api.about().then(setAbout).catch(() => undefined);
  }, []);

  const guard = async (fn: () => Promise<void>) => {
    if (!text.trim()) {
      toast.error("Write or pick a message first.");
      return;
    }
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const score = () =>
    guard(async () => {
      const s = await api.score(text.trim());
      setResult({ originalText: text.trim(), original: s });
    });

  const stress = (kind: StressKind, label: string) =>
    guard(async () => {
      const r = await api.stress(text.trim(), kind);
      setResult({
        originalText: r.original_text,
        original: r.original,
        perturbed: { label, text: r.perturbed_text, score: r.perturbed },
      });
    });

  const truncKey = about ? Object.keys(about.about.robustness).find((k) => /8 words|truncat/i.test(k)) : undefined;
  const truncRecall = about && truncKey ? about.about.robustness[truncKey].emergent_recall : undefined;

  return (
    <div className="narrow wide">
      <h2>Stress test</h2>
      <p>
        Change a message a little and see whether the model still gets it right. Patients make typos, downplay symptoms, and
        sometimes a message is cut off.
      </p>

      <div className="card form">
        <label htmlFor="stress-text">Message</label>
        <textarea id="stress-text" className="input" rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
        <p className="muted small">Pick an example</p>
        <ExampleChips examples={examples} onPick={setText} />
        <div className="btn-row">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void score()}>
            Score
          </button>
          {KINDS.map((k) => (
            <button key={k.kind} type="button" className="btn" disabled={busy} onClick={() => void stress(k.kind, k.label)}>
              {k.label}
            </button>
          ))}
        </div>
      </div>

      {result && (
        <div className="compare" aria-live="polite">
          <div>
            <ScoreCard score={result.original} title="Original message" />
            <p className="quote">{result.originalText}</p>
          </div>
          {result.perturbed ? (
            <div>
              <ScoreCard score={result.perturbed.score} title={result.perturbed.label} />
              <p className="quote">{result.perturbed.text || "(empty message)"}</p>
            </div>
          ) : (
            <div className="card empty calm">
              <p className="muted">Pick one of the buttons above to change the message and compare.</p>
            </div>
          )}
          {result.perturbed && <p className="verdict">{changeSentence(result.original, result.perturbed.score)}</p>}
        </div>
      )}

      <div className="card">
        <h3 className="card-title">Why cutting a message off matters</h3>
        <p>
          The model leans on a few key words. If a message is cut off before those words, or is only a few words long, the
          model can miss them.
          {truncRecall !== undefined &&
            ` On the synthetic test set, emergent recall fell to ${pct(truncRecall)} when only the first 8 words were kept.`}{" "}
          That is why very short messages go to a nurse first.
        </p>
      </div>
    </div>
  );
}
