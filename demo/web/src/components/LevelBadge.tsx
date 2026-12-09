import type { Level } from "../types";
import { LEVEL_LABEL } from "../util";

export default function LevelBadge({ level }: { level: Level }) {
  return <span className={`badge lvl-${level}`}>{LEVEL_LABEL[level]}</span>;
}
