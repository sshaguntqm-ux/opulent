import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, Menu, Search } from "lucide-react";
import { useAuth } from "../auth/auth-context";
import { initials, primaryRole } from "../auth/roles";
import { useNav } from "../nav/nav-context";
import { findByPath } from "../nav/navigation";
import NavRouter from "./NavRouter";
import Sidebar from "./Sidebar";

/** The one shared shell (sidebar + header) for every signed-in page. */
export default function AppLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const { payload } = useNav();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) return null;
  const role = primaryRole(user);
  const current = payload ? findByPath(payload.items, pathname) : undefined;
  const title = current?.label ?? (payload ? "Access denied" : "Opulent");

  const handleLogout = async (e: React.MouseEvent) => {
    e.preventDefault();
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="dashboard-container">
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      <Sidebar
        items={payload?.items ?? []}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        user={user}
        role={role}
        onLogout={handleLogout}
      />

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div className="header-left">
            <button className="mobile-menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">
              <Menu size={23} />
            </button>

            <div>
              <span className="header-date">OPULENT WORKSPACE</span>
              <h2>{title}</h2>
            </div>
          </div>

          <div className="header-actions">
            <div className="dashboard-search">
              <Search size={18} />
              <input placeholder="Search..." aria-label="Search" />
            </div>

            <button className="notification-button" aria-label="Notifications">
              <Bell size={20} />
              <span />
            </button>

            <div className="header-avatar">{initials(user)}</div>
          </div>
        </header>

        <div className="dashboard-content">
          <NavRouter />

          <footer className="dashboard-footer">Opulent Healthcare Management System</footer>
        </div>
      </main>
    </div>
  );
}
