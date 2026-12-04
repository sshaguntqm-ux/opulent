import { Link } from "react-router-dom";
import { Clock } from "lucide-react";

/** A menu entry the user is allowed to have, whose module has not been released yet. */
export default function ModuleUnavailable({ label }: { label: string }) {
  return (
    <section className="dashboard-panel">
      <div className="success-panel">
        <Clock size={52} />
        <h2>{label} is not available yet</h2>
        <p>This module has not been released. It will appear here as soon as it is ready.</p>
        <Link to="/dashboard" className="primary-button button-link">
          Back to dashboard
        </Link>
      </div>
    </section>
  );
}
