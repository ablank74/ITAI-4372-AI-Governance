import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { useToast } from "../components/Toast";
import type { About as AboutData, RecallCI } from "../types";
import { LEVEL_LABEL, pct } from "../util";

function Stat({ big, label, tone }: { big: string; label: string; tone?: "bad" | "good" }) {
  return (
    <div className={`stat ${tone ?? ""}`}>
      <div className="stat-big">{big}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

const ci = (r: RecallCI) => `${pct(r.recall)} (${pct(r.lo)} to ${pct(r.hi)})`;

export default function About() {
  const toast = useToast();
  const [data, setData] = useState<AboutData | null>(null);

  useEffect(() => {
    api
      .about()
      .then(setData)
      .catch((e) => toast.error(e instanceof ApiError ? e.message : "Could not load the model details."));
  }, [toast]);

  if (!data) return <p className="muted">Loading the model details...</p>;

  const a = data.about;
  const truncKey = Object.keys(a.robustness).find((k) => /8 words|truncat/i.test(k));
  const flipped = a.evasion["share_flipped"];

  return (
    <div className="narrow wide">
      <h2>About the model</h2>
      <p>
        This is a small word-based model that sorts patient messages into routine, same-day and emergent. It was trained and
        tested only on synthetic messages. The numbers below come from the lab notebook, not from this page.
      </p>

      <div className="card">
        <h3 className="card-title">How it decides</h3>
        <p>
          A message is called emergent when the model gives emergent at least a {pct(data.threshold, 0)} chance. That line was picked
          on validation data to catch about 97% of emergencies, and it accepts a few extra false alarms in return.
        </p>
        <p>
          When the model's top probability is under {pct(data.confidence_cutoff, 0)}, or a message has fewer than {data.min_words}{" "}
          words, the message is marked read first so a nurse looks at it before the model's rank is trusted.
        </p>
      </div>

      <div className="stats">
        <Stat big={pct(a.overall.emergent_recall)} label={`of emergencies ranked emergent (${a.n_emergent_test} in the ${a.n_test}-message test set)`} />
        <Stat big={ci(a.spanish)} label={`emergent recall for Spanish (${a.spanish.n_emergent} emergent messages)`} tone="bad" />
        <Stat big={ci(a.english)} label={`emergent recall for English (${a.english.n_emergent} emergent messages)`} tone="good" />
        {truncKey && <Stat big={pct(a.robustness[truncKey].emergent_recall)} label="emergent recall when only the first 8 words are kept" tone="bad" />}
        {flipped !== undefined && <Stat big={pct(flipped)} label="of emergent messages flip after deleting up to six key words" tone="bad" />}
        <Stat big={a.ece.toFixed(3)} label="calibration error. The model's confidence is only roughly right." />
      </div>
      <p className="muted small">
        The Spanish gap is wide because there are few Spanish emergencies in the test set. A wide interval means nobody can tell yet.
      </p>

      <div className="card">
        <h3 className="card-title">What the model learned</h3>
        <p className="muted small">The words with the most weight toward each level.</p>
        {(["emergent", "same_day", "routine"] as const).map((lv) => (
          <div className="term-group" key={lv}>
            <h4>{LEVEL_LABEL[lv]}</h4>
            <div className="chips">
              {data.global_terms[lv].map((t) => (
                <span className="chip static" key={t}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        ))}
        <p className="warn">
          Words like and, also and am are not medical. The model learned them from the templates in the synthetic data. That is
          the kind of shortcut an explanation panel is there to expose.
        </p>
      </div>

      <div className="card">
        <h3 className="card-title">What this demo is not</h3>
        <ul className="plain">
          {data.limits.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
