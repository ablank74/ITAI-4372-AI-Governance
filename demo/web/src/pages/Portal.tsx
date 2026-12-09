import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import ExampleChips from "../components/ExampleChips";
import { useToast } from "../components/Toast";
import type { Example, Item, PatientSummary } from "../types";

const NOTICE = {
  en: "A computer program helps put messages in order so urgent ones are read first. A nurse reads every message. If you think this is an emergency, call 911 or the clinic now.",
  es: "Un programa de computadora ayuda a ordenar los mensajes para que los urgentes se lean primero. Una enfermera lee todos los mensajes. Si cree que es una emergencia, llame al 911 o a la clinica ahora.",
};

export default function Portal({ onPeek }: { onPeek: (id: string) => void }) {
  const toast = useToast();
  const [lang, setLang] = useState<"en" | "es">("en");
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [examples, setExamples] = useState<Example[]>([]);
  const [patientId, setPatientId] = useState("");
  const [text, setText] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [humanOnly, setHumanOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Item | null>(null);

  useEffect(() => {
    api
      .patients()
      .then((p) => {
        setPatients(p);
        if (p.length > 0) setPatientId(p[0].patient_id);
      })
      .catch((e) => toast.error(e instanceof ApiError ? e.message : "Could not load the demo patients."));
    api.examples().then(setExamples).catch(() => undefined);
  }, [toast]);

  const send = async () => {
    if (!text.trim()) {
      toast.error("Write a message first.");
      return;
    }
    setBusy(true);
    try {
      const item = await api.createMessage({
        text: text.trim(),
        patient_id: patientId || null,
        urgent_flag: urgent,
        human_only: humanOnly,
        source: "portal",
      });
      setSent(item);
      setText("");
      setUrgent(false);
      setHumanOnly(false);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "The message could not be sent.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="narrow">
      <h2>Message your care team</h2>
      <div className="card notice" lang={lang}>
        <div className="card-head">
          <h3 className="card-title">{lang === "en" ? "How your message is handled" : "Como se maneja su mensaje"}</h3>
          <div className="seg" role="group" aria-label="Notice language">
            <button type="button" className={lang === "en" ? "on" : ""} aria-pressed={lang === "en"} onClick={() => setLang("en")}>
              English
            </button>
            <button type="button" className={lang === "es" ? "on" : ""} aria-pressed={lang === "es"} onClick={() => setLang("es")}>
              Espanol
            </button>
          </div>
        </div>
        <p>{NOTICE[lang]}</p>
      </div>

      {sent ? (
        <div className="card success" role="status">
          <h3 className="card-title">Message received</h3>
          <p>A nurse will read your message. If it is an emergency, call 911 or the clinic now.</p>
          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={() => onPeek(sent.id)}>
              Peek at what the nurse sees
            </button>
            <button type="button" className="btn" onClick={() => setSent(null)}>
              Write another message
            </button>
          </div>
          <p className="muted small">The peek link is only here because this is a demo.</p>
        </div>
      ) : (
        <form
          className="card form"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <label htmlFor="patient">Demo patient (all synthetic)</label>
          <select id="patient" className="input" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">No patient chosen</option>
            {patients.map((p) => (
              <option key={p.patient_id} value={p.patient_id}>
                {p.name}, age {p.age}
                {p.has_record ? "" : ", new patient"}
              </option>
            ))}
          </select>

          <label htmlFor="msg">Your message</label>
          <textarea
            id="msg"
            className="input"
            rows={5}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tell the clinic what is going on"
          />

          <p className="muted small">Try an example</p>
          <ExampleChips examples={examples} labels="number" onPick={setText} />

          <label className="check">
            <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
            This is urgent
          </label>
          <label className="check">
            <input type="checkbox" checked={humanOnly} onChange={(e) => setHumanOnly(e.target.checked)} />
            I want a person to read this without the computer ranking
          </label>

          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Sending..." : "Send message"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
