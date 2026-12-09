import type { Example } from "../types";

interface Props {
  examples: Example[];
  onPick: (text: string) => void;
  // "note" labels each chip with what the example shows. "number" hides that, for the patient-facing page.
  labels?: "note" | "number";
}

export default function ExampleChips({ examples, onPick, labels = "note" }: Props) {
  if (examples.length === 0) return null;
  return (
    <div className="chips" role="group" aria-label="Example messages">
      {examples.map((ex, i) => (
        <button
          key={ex.id}
          type="button"
          className="chip"
          title={`${ex.note} (synthetic test message)`}
          onClick={() => onPick(ex.text)}
        >
          {labels === "note" ? ex.note : `Example ${i + 1}`}
        </button>
      ))}
    </div>
  );
}
