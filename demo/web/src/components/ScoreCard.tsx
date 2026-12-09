import type { Level, Score } from "../types";
import { FLAG_TEXT, LEVEL_LABEL, pct } from "../util";
import LevelBadge from "./LevelBadge";

const ORDER: Level[] = ["emergent", "same_day", "routine"];

// The model's answer for one message: the level it picked, how sure it is, and what it said for each level.
export default function ScoreCard({ score, title }: { score: Score; title?: string }) {
  return (
    <div className="card score-card">
      {title && <h3 className="card-title">{title}</h3>}
      <div className="score-head">
        <LevelBadge level={score.level} />
        <span className="muted">
          Confidence <strong>{pct(score.confidence, 0)}</strong> on {score.n_words} words, {score.n_recognized} known to the model
        </span>
      </div>
      <div className="probs" role="list" aria-label="Probability for each level">
        {ORDER.map((lv) => (
          <div className="prob-row" role="listitem" key={lv}>
            <span className="prob-label">{LEVEL_LABEL[lv]}</span>
            <span className="prob-track">
              <span className={`prob-fill fill-${lv}`} style={{ width: `${Math.max(1, score.probs[lv] * 100)}%` }} />
            </span>
            <span className="prob-num">{pct(score.probs[lv], 0)}</span>
          </div>
        ))}
      </div>
      {score.flags.length > 0 && (
        <ul className="flag-list">
          {score.flags.map((f) => (
            <li key={f}>{FLAG_TEXT[f]}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
