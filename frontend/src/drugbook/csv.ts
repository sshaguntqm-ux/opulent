import { saveBlob } from "../api/client";
import type { Report } from "./types";

/** Builds the CSV in the browser from the report that is already on screen. Cells starting with = + - @ are neutralised. */
export function downloadCsv(r: Report): void {
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const lines = [r.columns.map((c) => cell(c.label)).join(","), ...r.items.map((row) => r.columns.map((c) => cell(row[c.key])).join(","))];
  saveBlob(new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" }), `${r.title.replace(/[^\w]+/g, "-").toLowerCase()}.csv`);
}
