import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { RoleCode } from "../api/types";
import { useAuth } from "./auth-context";
import { homePathFor, primaryRole } from "./roles";

interface Props {
  children: ReactNode;
  /** Roles allowed on this route (taken from the backend session, never from the URL). */
  roles?: RoleCode[];
  /** Onboarding routes stay reachable while access is restricted. */
  allowRestricted?: boolean;
}

/**
 * Client-side route gate. It only improves the experience: the backend independently
 * enforces authentication, role, clinic scope and professional approval on every API call.
 */
export default function ProtectedRoute({ children, roles, allowRestricted = false }: Props) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <div className="auth-container">
        <div className="auth-form-panel">
          <p className="field-hint" role="status">Loading your workspace…</p>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(primaryRole(user))) return <Navigate to={homePathFor(user)} replace />;
  if (!allowRestricted && user.access_restricted) return <Navigate to={homePathFor(user)} replace />;
  return <>{children}</>;
}
