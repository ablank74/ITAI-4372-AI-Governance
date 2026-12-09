import { useEffect, useState } from "react";
import { api } from "./api";
import { ToastProvider } from "./components/Toast";
import About from "./pages/About";
import Portal from "./pages/Portal";
import Queue from "./pages/Queue";
import Stress from "./pages/Stress";

type Tab = "queue" | "portal" | "stress" | "about";

const TABS: { id: Tab; label: string }[] = [
  { id: "queue", label: "Nurse queue" },
  { id: "portal", label: "Patient portal" },
  { id: "stress", label: "Stress test" },
  { id: "about", label: "About the model" },
];

type Health = "checking" | "ok" | "bad" | "down";

export default function App() {
  const [tab, setTab] = useState<Tab>("queue");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [health, setHealth] = useState<Health>("checking");

  useEffect(() => {
    api
      .health()
      .then((h) => setHealth(h.parity_ok ? "ok" : "bad"))
      .catch(() => setHealth("down"));
  }, []);

  const healthText: Record<Health, string> = {
    checking: "Checking the model",
    ok: "Model matches the notebook",
    bad: "Model check failed",
    down: "API not reachable",
  };

  return (
    <ToastProvider>
      <div className="banner" role="note">
        Prototype on synthetic data. Not a clinical tool. Do not use it with real patients.
      </div>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span>
            CareQueue <span className="brand-sub">demo</span>
          </span>
        </div>
        <nav aria-label="Main">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? "tab on" : "tab"}
              aria-current={tab === t.id ? "page" : undefined}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <span className={`health health-${health}`} title="Scores 25 saved messages at startup and compares them with the notebook">
          {healthText[health]}
        </span>
      </header>
      <main>
        {tab === "queue" && <Queue selectedId={selectedId} onSelect={setSelectedId} />}
        {tab === "portal" && (
          <Portal
            onPeek={(id) => {
              setSelectedId(id);
              setTab("queue");
            }}
          />
        )}
        {tab === "stress" && <Stress />}
        {tab === "about" && <About />}
      </main>
    </ToastProvider>
  );
}
