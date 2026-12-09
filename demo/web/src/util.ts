import type { Flag, Level } from "./types";

export const LEVEL_LABEL: Record<Level, string> = {
  emergent: "Emergent",
  same_day: "Same-day",
  routine: "Routine",
};

export const FLAG_TEXT: Record<Flag, string> = {
  low_confidence: "The model is not sure, so a nurse reads this first.",
  too_short: "Very short messages are not trusted to the model.",
  no_evidence: "None of the words are ones the model knows.",
};

// Words that carry no medical meaning. If one of them is the biggest push, the model is leaning on a shortcut.
const CONNECTORS = new Set(["and", "also", "and also", "am", "tambien", "y"]);

export function isConnector(term: string | undefined): boolean {
  return term !== undefined && CONNECTORS.has(term.toLowerCase());
}

export function pct(x: number, digits = 1): string {
  return `${(x * 100).toFixed(digits)}%`;
}

export function relTime(iso: string, now: number = Date.now()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 30) return "just now";
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
}

export function snippet(text: string, n = 90): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}...` : t;
}
