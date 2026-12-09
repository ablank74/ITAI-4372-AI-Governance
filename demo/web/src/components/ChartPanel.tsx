import type { Chart } from "../types";

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="chart-block">
      <h4>{title}</h4>
      {items.length === 0 ? (
        <p className="muted small">None listed.</p>
      ) : (
        <ul>
          {items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Synthetic chart for the nurse. It is read from the clinic record and never goes to the model.
export default function ChartPanel({ chart }: { chart: Chart | null }) {
  return (
    <section className="card chart-panel" aria-label="Chart for the nurse">
      <div className="card-head">
        <h3 className="card-title">Chart (nurse only)</h3>
        <span className="pill pill-neutral">Synthetic patient</span>
      </div>
      <p className="note-line">Shown to the nurse only. The model never sees this.</p>
      {!chart || !chart.has_record ? (
        <div className="empty calm">
          <strong>No chart on file (new patient)</strong>
          <p className="muted small">
            {chart?.note ?? "There is no history to show, so the nurse works from the message alone."}
          </p>
        </div>
      ) : (
        <>
          <p className="chart-who">
            <strong>{chart.name}</strong>, {chart.age}, {chart.sex}, prefers {chart.language}
          </p>
          <div className="chart-grid">
            <List title="Conditions" items={chart.conditions} />
            <List title="Medications" items={chart.medications} />
            <List title="Allergies" items={chart.allergies} />
          </div>
          {chart.vitals.length > 0 && (
            <table className="table">
              <caption>Latest vitals</caption>
              <tbody>
                {chart.vitals.map((v) => (
                  <tr key={v.label}>
                    <th scope="row">{v.label}</th>
                    <td>{v.value}</td>
                    <td className="muted">{v.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {chart.recent_visits.length > 0 && (
            <table className="table">
              <caption>Recent visits</caption>
              <tbody>
                {chart.recent_visits.map((v) => (
                  <tr key={`${v.date}-${v.reason}`}>
                    <th scope="row">{v.date}</th>
                    <td>{v.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {chart.note && <p className="muted small">{chart.note}</p>}
        </>
      )}
    </section>
  );
}
