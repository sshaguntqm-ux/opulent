import { Download, Eye, FileText } from "lucide-react";
import { formatDate, formatSize } from "../clinic/format";
import { docLabel } from "./format";
import type { FileInfo } from "./types";

export interface DocRowData extends FileInfo {
  id: string;
  credential_type: string;
  has_file: boolean;
  verification_status?: string;
}

const VERIFY_CLASS: Record<string, string> = { verified: "status-completed", pending: "status-pending", rejected: "status-rejected" };

interface Props {
  documents: DocRowData[];
  onView: (d: DocRowData) => void;
  onDownload: (d: DocRowData) => void;
  emptyText?: string;
}

/** Read-only documents: type, file name + details, upload date, verification, View / Download. */
export default function ProfDocs({ documents, onView, onDownload, emptyText = "No documents uploaded." }: Props) {
  const files = documents.filter((d) => d.has_file);
  if (!files.length) return <p className="queue-description">{emptyText}</p>;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Document</th>
            <th>File</th>
            <th>Uploaded</th>
            {files.some((d) => d.verification_status) && <th>Verification</th>}
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {files.map((d) => (
            <tr key={d.id}>
              <td>{docLabel(d.credential_type)}</td>
              <td>
                <span className="file-name"><FileText size={15} /> {d.original_name ?? "Uploaded file"}</span>
                <small className="cell-sub">{[d.mime_type === "application/pdf" ? "PDF" : d.mime_type?.replace("image/", "").toUpperCase(), d.size_bytes ? formatSize(d.size_bytes) : null].filter(Boolean).join(" · ")}</small>
              </td>
              <td>{formatDate(d.uploaded_at)}</td>
              {files.some((x) => x.verification_status) && (
                <td>{d.verification_status && <span className={`status-badge ${VERIFY_CLASS[d.verification_status] ?? "status-upcoming"}`}>{d.verification_status}</span>}</td>
              )}
              <td className="cell-actions">
                <button type="button" className="secondary-button small" onClick={() => onView(d)}><Eye size={14} /> View</button>
                <button type="button" className="secondary-button small" onClick={() => onDownload(d)}><Download size={14} /> Download</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
