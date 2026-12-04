import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { downloadFile, errorMessage, saveBlob } from "../api/client";
import Modal from "../components/Modal";

interface Props {
  /** API path of the document (always fetched with the Bearer token; there is no public URL). */
  path: string;
  title: string;
  onClose: () => void;
}

/** Previews a PDF or image fetched through the authenticated API, with a secure download button. */
export default function DocumentPreview({ path, title, onClose }: Props) {
  const [file, setFile] = useState<{ url: string; blob: Blob; filename: string; type: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    void (async () => {
      try {
        const { blob, filename } = await downloadFile(path);
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setFile({ url: objectUrl, blob, filename, type: blob.type });
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);

  return (
    <Modal title={title} onClose={onClose} wide>
      {error && <div className="form-message" role="alert">{error}</div>}
      {!file && !error && <p className="field-hint" role="status">Loading document…</p>}
      {file && (
        <>
          <div className="preview-frame">
            {file.type === "application/pdf" ? (
              <iframe src={file.url} title={title} />
            ) : file.type.startsWith("image/") ? (
              <img src={file.url} alt={title} />
            ) : (
              <p className="field-hint">This file type cannot be previewed. Use Download.</p>
            )}
          </div>
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={() => saveBlob(file.blob, file.filename)}>
              <Download size={16} /> Download
            </button>
            <button type="button" className="primary-button" onClick={onClose}>Close</button>
          </div>
        </>
      )}
    </Modal>
  );
}
