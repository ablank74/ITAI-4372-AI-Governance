import type { Score } from "../types";
import { isConnector } from "../util";

// Signed bars: right of the middle line pushes toward emergent, left pushes toward routine.
export default function TermBars({ terms }: { terms: Score["terms"] }) {
  if (terms.length === 0) {
    return <p className="muted">No words in this message are ones the model knows, so there is nothing to explain.</p>;
  }
  const max = Math.max(...terms.map((t) => Math.abs(t.contribution)), 0.001);
  const connector = isConnector(terms[0]?.term);
  return (
    <div>
      <p className="muted small">
        Each bar is one word or word pair. Bars to the right pushed the message toward emergent. Bars to the left pushed it
        toward routine.
      </p>
      <div className="terms">
        {terms.map((t) => {
          const w = (Math.abs(t.contribution) / max) * 50;
          const positive = t.contribution >= 0;
          return (
            <div className="term-row" key={t.term}>
              <span className="term-name">{t.term}</span>
              <span className="term-track" aria-hidden="true">
                <span className="term-mid" />
                <span
                  className={positive ? "term-bar pos" : "term-bar neg"}
                  style={{ left: positive ? "50%" : `${50 - w}%`, width: `${w}%` }}
                />
              </span>
              <span className="term-num">
                {positive ? "+" : ""}
                {t.contribution.toFixed(2)}
              </span>
            </div>
          );
        })}
      </div>
      {connector && (
        <p className="warn">
          The biggest push here comes from a connecting word. These words are a shortcut learned from the synthetic
          templates, not medicine.
        </p>
      )}
    </div>
  );
}
