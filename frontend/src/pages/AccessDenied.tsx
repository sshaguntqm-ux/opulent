import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { useAuth } from "../auth/auth-context";
import { homePathFor } from "../auth/roles";

/** Shown for any page the signed-in user's sidebar does not include (hidden, other role's, unknown). */
export default function AccessDenied() {
  const { user } = useAuth();
  return (
    <section className="dashboard-panel">
      <div className="success-panel">
        <Lock size={52} />
        <h2>Access denied</h2>
        <p>You do not have access to this page. If you think this is a mistake, please contact your administrator.</p>
        <Link to={user ? homePathFor(user) : "/login"} className="primary-button button-link">
          Back to your workspace
        </Link>
      </div>
    </section>
  );
}
