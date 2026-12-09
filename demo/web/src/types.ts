// Types for the CareQueue demo API (FastAPI). All data behind it is synthetic.

export type Level = "routine" | "same_day" | "emergent";
export type Flag = "low_confidence" | "too_short" | "no_evidence";
export type Bucket = "patient_urgent" | "emergent" | "read_first" | "same_day" | "routine";

export interface Score {
  level: Level;
  probs: { routine: number; same_day: number; emergent: number };
  p_emergent: number;
  confidence: number;
  terms: { term: string; contribution: number }[];
  n_words: number;
  n_recognized: number;
  flags: Flag[];
  read_first: boolean;
}

export interface Chart {
  patient_id: string;
  name: string;
  age: number;
  sex: string;
  language: string;
  has_record: boolean;
  conditions: string[];
  medications: string[];
  allergies: string[];
  vitals: { label: string; value: string; date: string }[];
  recent_visits: { date: string; reason: string }[];
  note: string | null;
}

export interface PatientSummary {
  patient_id: string;
  name: string;
  age: number;
  language: string;
  has_record: boolean;
}

export interface Item {
  id: string;
  created_at: string;
  text: string;
  source: "portal" | "phone";
  patient_id: string | null;
  urgent_flag: boolean;
  human_only: boolean;
  status: "open" | "done";
  score: Score;
  ranking_applied: boolean;
  model_level: Level;
  effective_level: Level;
  overridden: boolean;
  bucket: Bucket;
  bucket_label: string;
  chart: Chart | null;
}

export interface Health {
  status: "ok";
  parity_ok: boolean;
  parity_max_diff: number;
  synthetic: true;
  threshold: number;
  confidence_cutoff: number;
}

export interface RecallCI {
  recall: number;
  lo: number;
  hi: number;
  n_emergent: number;
}

export interface About {
  threshold: number;
  confidence_cutoff: number;
  min_words: number;
  global_terms: { routine: string[]; same_day: string[]; emergent: string[] };
  about: {
    overall: {
      emergent_recall: number;
      under_triage_E_to_routine: number;
      accuracy: number;
      [k: string]: number;
    };
    english: RecallCI;
    spanish: RecallCI;
    robustness: Record<string, { emergent_recall: number }>;
    ece: number;
    evasion: Record<string, number>;
    n_test: number;
    n_emergent_test: number;
  };
  limits: string[];
}

export interface Example {
  id: string;
  text: string;
  true_label: string;
  model_says: string;
  p_emergent: number;
  language: string;
  age_group: string;
  clinic: string;
  style: string;
  note: string;
}

export type StressKind = "truncate" | "typos" | "minimize" | "negation";

export interface StressResult {
  kind: string;
  original_text: string;
  perturbed_text: string;
  original: Score;
  perturbed: Score;
}

export interface NewMessage {
  text: string;
  patient_id?: string | null;
  urgent_flag?: boolean;
  human_only?: boolean;
  source?: "portal" | "phone";
}

export interface AuditEvent {
  ts: string;
  event: string;
  message_id: string | null;
  details: Record<string, unknown>;
}

export interface AuditSummary {
  by_language: { language: string; messages: number; overrides: number; urgent_flags: number }[];
  totals: { messages: number; overrides: number; urgent_flags: number };
}
