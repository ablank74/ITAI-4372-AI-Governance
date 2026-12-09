import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import type { PatientSummary } from "../types";
import { useToast } from "./Toast";

interface Props {
  patients: PatientSummary[];
  onAdded: (id: string) => void;
}

// A nurse types what a patient said on the phone. It is ranked like any portal message.
export default function IntakeBox({ patients, onAdded }: Props) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [patientId, setPatientId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!patientId && patients.length > 0) setPatientId(patients[0].patient_id);
  }, [patients, patientId]);

  const add = async () => {
    if (!text.trim()) {
      toast.error("Type the message first.");
      return;
    }
    setBusy(true);
    try {
      const item = await api.createMessage({ text: text.trim(), patient_id: patientId || null, source: "phone" });
      setText("");
      toast.info("Phone note added and ranked.");
      onAdded(item.id);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not add the note.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="card intake"
      onSubmit={(e) => {
        e.preventDefault();
        void add();
      }}
    >
      <h3 className="card-title">Add a phone-intake note</h3>
      <label htmlFor="intake-text" className="sr-only">
        What the patient said on the phone
      </label>
      <textarea
        id="intake-text"
        className="input"
        rows={2}
        maxLength={2000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="What the patient said on the phone"
      />
      <div className="btn-row">
        <label htmlFor="intake-patient" className="sr-only">
          Synthetic demo patient
        </label>
        <select id="intake-patient" className="input grow" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
          <option value="">No patient chosen</option>
          {patients.map((p) => (
            <option key={p.patient_id} value={p.patient_id}>
              {p.name} (synthetic, age {p.age})
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Add
        </button>
      </div>
    </form>
  );
}
