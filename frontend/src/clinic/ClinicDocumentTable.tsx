import { Download, Eye, Trash2 } from "lucide-react";
import { formatDay, formatSize } from "./format";
import type { ClinicDocument } from "./types";

interface Props {
  documents: ClinicDocument[];
  onView: (doc: ClinicDocument) => void;
  onDownload: (doc: ClinicDocument) => void;
  /** Provide to show a Remove button (Admin, while editing is permitted). */
  onRemove?: (doc: ClinicDocument) => void;
  emptyText?: string;
}

const VERIFY_CLASS: Record<string, string> = { verified: "status-completed", pending: "status-pending", rejected: "status-rejected" };

/** Documents with name, type, upload date, verification status and View / Download (/ Remove) actions. */
export default function ClinicDocumentTable({ documents, onView, onDownload, onRemove, emptyText = "No documents uploaded." }: Props) {
  if (!documents.length) return <p className="queue-description">{emptyText}</p>;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Document</th>
            <th>File name</th>
            <th>Uploaded</th>
            <th>Verification</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {documents.map((d) => (
            <tr key={d.id} className={d.superseded ? "row-muted" : undefined}>
              <td>
                {d.label}
                {d.superseded && <small className="menu-tag">Replaced</small>}
              </td>
              <td>
                {d.original_name}
                <small className="cell-sub">{formatSize(d.size_bytes)}</small>
              </td>
              <td>{formatDay(d.uploaded_at)}</td>
              <td><span className={`status-badge ${VERIFY_CLASS[d.verification_status] ?? "status-upcoming"}`}>{d.verification_status}</span></td>
              <td className="cell-actions">
                <button type="button" className="icon-button" onClick={() => onView(d)} aria-label={`View ${d.label}`} title="View">
                  <Eye size={16} />
                </button>
                <button type="button" className="icon-button" onClick={() => onDownload(d)} aria-label={`Download ${d.label}`} title="Download">
                  <Download size={16} />
                </button>
                {onRemove && !d.superseded && (
                  <button type="button" className="icon-button danger" onClick={() => onRemove(d)} aria-label={`Remove ${d.label}`} title="Remove">
                    <Trash2 size={16} />
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
