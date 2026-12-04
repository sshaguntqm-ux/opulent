import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth/auth-context";
import { onboardingPath } from "../auth/roles";
import { useNav } from "../nav/nav-context";
import { findByPath } from "../nav/navigation";
import { PAGES } from "../nav/pageRegistry";
import AccessDenied from "../pages/AccessDenied";
import ModuleUnavailable from "../pages/ModuleUnavailable";

/**
 * Renders the page for the current URL, but only if the user's backend-computed menu contains
 * it. A hidden or foreign page shows Access Denied. (The API independently enforces
 * authorization; this is the matching user-facing behaviour.)
 */
export default function NavRouter() {
  const { status, payload, error, reload } = useNav();
  const { user } = useAuth();
  const { pathname } = useLocation();

  if (status === "loading") return <p className="field-hint" role="status">Loading your menu…</p>;

  if (status === "error" || !payload) {
    return (
      <div className="form-message" role="alert">
        {error || "Could not load your menu."}{" "}
        <button type="button" className="view-all-button" onClick={() => void reload()}>
          Try again
        </button>
      </div>
    );
  }

  const item = findByPath(payload.items, pathname);
  if (!item) {
    // restricted users are sent to their onboarding entry instead of an error page
    const own = user ? onboardingPath(user) : null;
    const first = payload.restricted
      ? (own && findByPath(payload.items, own) ? own : payload.items.find((i) => i.path)?.path)
      : null;
    return first ? <Navigate to={first} replace /> : <AccessDenied />;
  }

  const Page = item.implemented ? PAGES[item.key] : undefined;
  return Page ? <Page /> : <ModuleUnavailable label={item.label} />;
}
