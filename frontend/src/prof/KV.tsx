import type { ReactNode } from "react";

/** A titled panel of label / value pairs: the one layout used by every read-only detail page. */
export function KVSection({ title, hint, children, columns }: { title: string; hint?: string; children: ReactNode; columns?: 2 | 3 }) {
  return (
    <section className="dashboard-panel section-card">
      <div className="panel-heading"><div><h3>{title}</h3>{hint && <p>{hint}</p>}</div></div>
      <dl className={`kv-grid${columns === 3 ? " kv-grid-3" : ""}`}>{children}</dl>
    </section>
  );
}

export function KV({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  const empty = value === null || value === undefined || value === "";
  return (
    <div className={`kv-item${wide ? " kv-wide" : ""}`}>
      <dt>{label}</dt>
      <dd>{empty ? "—" : value}</dd>
    </div>
  );
}
