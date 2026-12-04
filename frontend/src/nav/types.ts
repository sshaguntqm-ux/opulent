import type { RoleCode } from "../api/types";

/** One sidebar entry as computed by the backend (GET /navigation/me). */
export interface NavItem {
  key: string;
  label: string;
  icon: string;
  /** null for groups (an entry that only holds children). */
  path: string | null;
  /** false = page not built yet: shown disabled with a "Coming soon" tag. */
  implemented: boolean;
  /** Rendered in the bottom block of the sidebar (Settings). */
  bottom: boolean;
  /** The page also owns sub-URLs such as /x/:id. */
  prefix: boolean;
  children?: NavItem[];
}

export interface NavPayload {
  role: RoleCode;
  /** Unapproved Doctor/Nurse or a Patient who has not finished onboarding. */
  restricted: boolean;
  items: NavItem[];
}

// ---- Role Menu Management (GET/PUT /navigation/settings) ----

export type ConfigurableRole = "doctor" | "nurse" | "patient";

export interface RoleMenuSetting {
  key: string;
  label: string;
  icon: string;
  locked: boolean;
  implemented: boolean;
  default_visible: boolean;
  visible: boolean;
}

export interface RoleMenuView {
  role: ConfigurableRole;
  is_default: boolean;
  last_changed_at: string | null;
  items: RoleMenuSetting[];
}

export interface MenuSettingsPayload {
  clinic_id: string;
  clinics: { id: string; name: string }[];
  roles: Record<ConfigurableRole, RoleMenuView>;
}
