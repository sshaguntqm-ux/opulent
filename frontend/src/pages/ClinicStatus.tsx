import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Clock, ClipboardList, ShieldAlert } from "lucide-react";
import { downloadFile, errorMessage, request, saveBlob } from "../api/client";
import { useAuth } from "../auth/auth-context";
import ClinicDocumentTable from "../clinic/ClinicDocumentTable";
import ClinicProfileView from "../clinic/ClinicProfileView";
import DocumentPreview from "../clinic/DocumentPreview";
import { formatDate } from "../clinic/format";
import HistoryList from "../clinic/HistoryList";
import StatusBadge from "../clinic/StatusBadge";
import type { ClinicDocument, OnboardingView } from "../clinic/types";
import Modal from "../components/Modal";

const popupKey = (d: OnboardingView) => `opulent.clinic_popup.${d.id}.${d.approval_status}.${d.status_changed_at ?? ""}`;

function popupAlreadySeen(d: OnboardingView): boolean {
  try {
    return sessionStorage.getItem(popupKey(d)) === "1";
  } catch {
    return false;
  }
}

interface ViewProps {
  data: OnboardingView;
  organisationName: string;
}

/** What an Admin sees for their clinic's registration. Presentational: data comes from the API. */
export function ClinicStatusView({ data, organisationName }: ViewProps) {
  const status = data.approval_status;
  const [preview, setPreview] = useState<ClinicDocument | null>(null);
  const [popupOpen, setPopupOpen] = useState(() => (status === "rejected" || status === "suspended") && !popupAlreadySeen(data));
  const [showApplication, setShowApplication] = useState(status === "approved");

  const closePopup = () => {
    setPopupOpen(false);
    try {
      sessionStorage.setItem(popupKey(data), "1");
    } catch {
      /* ignore */
    }
  };

  const correctionsSent = status === "suspended" && data.history[0]?.event === "corrections_submitted";
  const docPath = (d: ClinicDocument) => `/clinic-onboarding/documents/${d.id}/download`;

  return (
    <>
      <section className="dashboard-panel status-panel">
        {status === "profile_incomplete" && (
          <div className="success-panel">
            <ClipboardList size={52} />
            <h2>Complete Your Clinic Registration</h2>
            <p>Please complete your clinic profile and upload all required documents to submit your organization for approval.</p>
            <Link to="/admin/clinic-onboarding" className="primary-button button-link">Complete Clinic Profile</Link>
          </div>
        )}

        {status === "pending_approval" && (
          <div className="success-panel">
            <Clock size={52} />
            <h2>Status: Pending Approval</h2>
            <p>
              Your clinic registration has been submitted successfully and is currently awaiting review by the Super Admin. You will be
              notified by email once a decision has been made.
            </p>
            <dl className="kv-grid status-kv">
              <div className="kv-item"><dt>Organization name</dt><dd>{organisationName}</dd></div>
              <div className="kv-item"><dt>Submission date</dt><dd>{formatDate(data.submitted_at)}</dd></div>
              <div className="kv-item"><dt>Current status</dt><dd><StatusBadge status={status} /></dd></div>
            </dl>
          </div>
        )}

        {status === "rejected" && (
          <div className="alert-panel alert-danger" role="alert">
            <AlertTriangle size={34} />
            <div>
              <h2>Clinic Registration Rejected</h2>
              <p>Your clinic registration has been rejected by the Super Admin.</p>
              <dl className="kv-grid status-kv">
                <div className="kv-item"><dt>Organization name</dt><dd>{organisationName}</dd></div>
                <div className="kv-item"><dt>Rejection date</dt><dd>{formatDate(data.status_changed_at)}</dd></div>
                <div className="kv-item kv-wide"><dt>Rejection reason</dt><dd className="reason-text">{data.status_reason ?? "—"}</dd></div>
              </dl>
              <Link to="/admin/clinic-onboarding" className="primary-button button-link">Edit Clinic Information &amp; Documents</Link>
            </div>
          </div>
        )}

        {status === "suspended" && (
          <div className="alert-panel alert-danger" role="alert">
            <ShieldAlert size={34} />
            <div>
              <h2>Clinic Account Suspended</h2>
              <p>Your clinic account has been suspended by the Super Admin.</p>
              <dl className="kv-grid status-kv">
                <div className="kv-item"><dt>Organization name</dt><dd>{organisationName}</dd></div>
                <div className="kv-item"><dt>Suspension date</dt><dd>{formatDate(data.status_changed_at)}</dd></div>
                <div className="kv-item kv-wide"><dt>Suspension reason</dt><dd className="reason-text">{data.status_reason ?? "—"}</dd></div>
              </dl>
              <p className="field-hint">
                Updating your information does not reactivate the clinic. Only the Super Admin can lift the suspension.
                {correctionsSent ? " Your latest corrections have been sent to the Super Admin for review." : ""}
              </p>
              <Link to="/admin/clinic-onboarding" className="primary-button button-link">Edit Clinic Information &amp; Documents</Link>
            </div>
          </div>
        )}

        {status === "approved" && (
          <div className="success-panel">
            <CheckCircle2 size={52} />
            <h2>Clinic Approved</h2>
            <p>Your clinic registration has been approved. Below is your approved clinic profile.</p>
            <dl className="kv-grid status-kv">
              <div className="kv-item"><dt>Organization name</dt><dd>{organisationName}</dd></div>
              <div className="kv-item"><dt>Approved on</dt><dd>{formatDate(data.reviewed_at)}</dd></div>
              <div className="kv-item"><dt>Current status</dt><dd><StatusBadge status={status} /></dd></div>
            </dl>
          </div>
        )}
      </section>

      {status !== "profile_incomplete" && status !== "approved" && (
        <button type="button" className="secondary-button" onClick={() => setShowApplication((v) => !v)}>
          {showApplication ? "Hide submitted application" : "View submitted application"}
        </button>
      )}

      {(showApplication || status === "approved") && status !== "profile_incomplete" && (
        <>
          <ClinicProfileView profile={data.profile} />
          <section className="dashboard-panel section-card">
            <div className="panel-heading"><div><h3>E. Uploaded Documents</h3></div></div>
            <ClinicDocumentTable
              documents={data.documents}
              onView={setPreview}
              onDownload={(d) => void downloadFile(docPath(d)).then(({ blob, filename }) => saveBlob(blob, filename))}
            />
          </section>
        </>
      )}

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Application history</h3><p>Every status change, with reasons</p></div></div>
        <HistoryList items={data.history} />
      </section>

      {preview && <DocumentPreview path={docPath(preview)} title={preview.label} onClose={() => setPreview(null)} />}

      {popupOpen && (status === "rejected" || status === "suspended") && (
        <Modal title={status === "rejected" ? "Clinic Registration Rejected" : "Clinic Account Suspended"} onClose={closePopup}>
          <p>
            {status === "rejected"
              ? "Your clinic registration has been rejected by the Super Admin."
              : "Your clinic account has been suspended by the Super Admin."}
          </p>
          <dl className="kv-grid status-kv">
            <div className="kv-item"><dt>Organization name</dt><dd>{organisationName}</dd></div>
            <div className="kv-item"><dt>{status === "rejected" ? "Rejection date" : "Suspension date"}</dt><dd>{formatDate(data.status_changed_at)}</dd></div>
            <div className="kv-item kv-wide"><dt>{status === "rejected" ? "Rejection reason" : "Suspension reason"}</dt><dd className="reason-text">{data.status_reason ?? "—"}</dd></div>
          </dl>
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={closePopup}>Close</button>
            <Link to="/admin/clinic-onboarding" className="primary-button button-link modal-link" onClick={closePopup}>
              Edit Clinic Information &amp; Documents
            </Link>
          </div>
        </Modal>
      )}
    </>
  );
}

export default function ClinicStatus() {
  const { user, refreshUser } = useAuth();
  const [data, setData] = useState<OnboardingView | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data: d } = await request<OnboardingView>("/clinic-onboarding");
        if (cancelled) return;
        setData(d);
        // keep the session's view of the clinic in sync (e.g. approved or suspended while the page was open)
        if (user?.clinic_approval && user.clinic_approval.status !== d.approval_status) void refreshUser();
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
    // run once on mount: `user` is read only for the sync check above
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) return <div className="form-message" role="alert">{error}</div>;
  if (!data) return <p className="field-hint" role="status">Loading your application…</p>;
  return <ClinicStatusView data={data} organisationName={data.profile.name ?? user?.clinic_approval?.name ?? "Your clinic"} />;
}

