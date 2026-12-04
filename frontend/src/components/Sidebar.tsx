import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Activity, ChevronDown, ChevronRight, LogOut, X } from "lucide-react";
import type { SessionUser } from "../api/types";
import { fullName, initials, roleLabel } from "../auth/roles";
import { isGroupActive } from "../nav/navigation";
import { iconFor } from "../nav/icons";
import type { NavItem } from "../nav/types";
import type { RoleCode } from "../api/types";

interface Props {
  items: NavItem[];
  open: boolean;
  onClose: () => void;
  user: SessionUser;
  role: RoleCode;
  onLogout: (e: React.MouseEvent) => void;
}

/**
 * The existing sidebar markup, driven by the menu the backend computed for this user.
 * Supports nested submenus (expand/collapse), disabled "Coming soon" entries, and the
 * existing mobile open/close behaviour.
 */
export default function Sidebar({ items, open, onClose, user, role, onLogout }: Props) {
  const { pathname } = useLocation();
  // explicit user choice per group; otherwise a group is open while one of its pages is active
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const renderItem = (item: NavItem, depth = 0) => {
    const Icon = iconFor(item.icon);
    const sub = depth > 0 ? " sub" : "";

    if (item.children?.length) {
      const isOpen = expanded[item.key] ?? isGroupActive(item, pathname);
      return (
        <div key={item.key}>
          <button
            type="button"
            className={`sidebar-menu-item${isGroupActive(item, pathname) ? " group-active" : ""}`}
            aria-expanded={isOpen}
            onClick={() => setExpanded((e) => ({ ...e, [item.key]: !isOpen }))}
          >
            <Icon size={19} />
            <span>{item.label}</span>
            {isOpen ? <ChevronDown size={16} className="sidebar-chevron" /> : <ChevronRight size={16} className="sidebar-chevron" />}
          </button>
          {isOpen && <div className="sidebar-submenu">{item.children.map((c) => renderItem(c, depth + 1))}</div>}
        </div>
      );
    }

    if (item.implemented && item.path) {
      return (
        <NavLink
          key={item.key}
          to={item.path}
          end={!item.prefix}
          className={({ isActive }) => `sidebar-menu-item${sub}${isActive ? " active" : ""}`}
          onClick={onClose}
        >
          <Icon size={19} />
          <span>{item.label}</span>
        </NavLink>
      );
    }

    return (
      <button key={item.key} type="button" className={`sidebar-menu-item sidebar-menu-disabled${sub}`} disabled title="Not available yet">
        <Icon size={19} />
        <span>{item.label}</span>
        <small className="coming-soon-tag">Coming soon</small>
      </button>
    );
  };

  const main = items.filter((i) => !i.bottom);
  const bottom = items.filter((i) => i.bottom);

  return (
    <aside className={`dashboard-sidebar ${open ? "sidebar-open" : ""}`}>
      <div className="dashboard-logo">
        <div className="dashboard-logo-icon">
          <Activity size={24} />
        </div>
        <span>Opulent</span>
        <button className="sidebar-close" onClick={onClose} aria-label="Close navigation">
          <X size={20} />
        </button>
      </div>

      <div className="sidebar-section-label">WORKSPACE</div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        {main.map((i) => renderItem(i))}
      </nav>

      <div className="sidebar-bottom">
        {bottom.map((i) => renderItem(i))}

        <div className="sidebar-user">
          <div className="user-avatar">{initials(user)}</div>
          <div className="user-details">
            <strong>{fullName(user)}</strong>
            <span>{roleLabel(role)}</span>
          </div>
        </div>

        <Link to="/login" className="sidebar-logout" onClick={onLogout}>
          <LogOut size={18} />
          Sign out
        </Link>
      </div>
    </aside>
  );
}
