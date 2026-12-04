
import { useEffect, useState } from "react";
import { Lock, RotateCcw, Save } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { useToast } from "../components/toast-context";
import { iconFor } from "../nav/icons";
import { useNav } from "../nav/nav-context";
import type { ConfigurableRole, MenuSettingsPayload, RoleMenuView } from "../nav/types";

const ROLES: { key: ConfigurableRole; label: string }[] = [
  { key: "doctor", label: "Doctor" },
  { key: "nurse", label: "Nurse" },
  { key: "patient", label: "Patient" },
];

type Drafts = Record<ConfigurableRole, Record<string, boolean>>;
const EMPTY: Drafts = { doctor: {}, nurse: {}, patient: {} };

const fetchSettings = (clinicId?: string) =>
  request<MenuSettingsPayload>(`/navigation/settings${clinicId ? `?clinic_id=${encodeURIComponent(clinicId)}` : ""}`);

/**
 * Settings → Role Menu Management (Admin only; the API refuses anyone else).
 * Hiding an entry only removes it from that role's sidebar in this clinic and blocks its page.
 * It never grants access to anything: permissions are always enforced by the server.
 */
export default function RoleMenuManagement() {
  const toast = useToast();
  const { reload: reloadNav } = useNav();

  const [data, setData] = useState<MenuSettingsPayload | null>(null);
  const [loadError, setLoadError] = useState("");
  const [role, setRole] = useState<ConfigurableRole>("doctor");
  const [drafts, setDrafts] = useState<Drafts>(EMPTY);
  const [busy, setBusy] = useState(false);

  // (re)load from the server: used by "Try again" and when the Admin switches clinic
  const load = async (clinicId?: string) => {
    try {
      const { data: d } = await fetchSettings(clinicId);
      setData(d);
      setDrafts(EMPTY);
      setLoadError("");
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data: d } = await fetchSettings();
        if (!cancelled) setData(d);
      } catch (err) {
        if (!cancelled) setLoadError(errorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loadError) {
    return (
      <div className="form-message" role="alert">
        {loadError}{" "}
        <button type="button" className="view-all-button" onClick={() => void load()}>
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <p className="field-hint" role="status">Loading menu settings…</p>;

  const view: RoleMenuView = data.roles[role];
  const draft = drafts[role];
  const dirty = Object.keys(draft).length > 0;
  const visibleOf = (key: string, saved: boolean) => draft[key] ?? saved;
  const clinicName = data.clinics.find((c) => c.id === data.clinic_id)?.name ?? "this clinic";

  const toggle = (key: string, savedValue: boolean, next: boolean) => {
    setDrafts((all) => {
      const current = { ...all[role] };
      if (next === savedValue) delete current[key];
      else current[key] = next;
      return { ...all, [role]: current };
    });
  };

  const apply = (updated: RoleMenuView) => {
    setData((d) => (d ? { ...d, roles: { ...d.roles, [updated.role]: updated } } : d));
    setDrafts((all) => ({ ...all, [updated.role]: {} }));
    void reloadNav();
  };

  const save = async () => {
    if (busy || !dirty) return;
    setBusy(true);
    try {
      const { data: updated, message } = await request<RoleMenuView>(`/navigation/settings/${role}`, {
        method: "PUT",
        body: {
          clinic_id: data.clinic_id,
          items: view.items.filter((i) => !i.locked).map((i) => ({ key: i.key, visible: visibleOf(i.key, i.visible) })),
        },
      });
      apply(updated);
      toast.success(message || "Menu configuration saved");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (busy) return;
    if (!window.confirm(`Reset the ${role} menu to its default for ${clinicName}?`)) return;
    setBusy(true);
    try {
      const { data: updated, message } = await request<RoleMenuView>(`/navigation/settings/${role}/reset`, {
        method: "POST",
        body: { clinic_id: data.clinic_id },
      });
      apply(updated);
      toast.success(message || "Menu configuration reset to defaults");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="dashboard-panel">
      <div className="panel-heading">
        <div>
          <h3>Role Menu Management</h3>
          <p>Choose which sidebar menus each role sees in {clinicName}.</p>
        </div>
      </div>

      {data.clinics.length > 1 && (
        <div className="form-group">
          <label htmlFor="clinic">Clinic</label>
          <select
            id="clinic"
            className="form-select"
            value={data.clinic_id}
            onChange={(e) => void load(e.target.value)}
            disabled={busy || ROLES.some((r) => Object.keys(drafts[r.key]).length > 0)}
          >
            {data.clinics.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      )}

      <div className="role-tabs" role="tablist" aria-label="Role">
        {ROLES.map((r) => (
          <button
            key={r.key}
            type="button"
            role="tab"
            aria-selected={role === r.key}
            className={`role-tab${role === r.key ? " active" : ""}`}
            onClick={() => setRole(r.key)}
          >
            {r.label}
            {Object.keys(drafts[r.key]).length > 0 && <span className="role-tab-dot" title="Unsaved changes" />}
          </button>
        ))}
      </div>

      <p className="field-hint">
        Hiding a menu removes it from the {role}&apos;s sidebar and blocks its page. It never grants extra access:
        what users can do is always enforced by the server. Changes appear the next time the user loads or returns to the app.
      </p>

      <div className="menu-rows">
        {view.items.map((item) => {
          const Icon = iconFor(item.icon);
          const on = visibleOf(item.key, item.visible);
          return (
            <div className="menu-row" key={item.key}>
              <div className="menu-row-label">
                <Icon size={18} />
                <span>{item.label}</span>
                {item.locked && <small className="menu-tag"><Lock size={11} /> Always on</small>}
                {!item.implemented && <small className="menu-tag">Coming soon</small>}
              </div>

              <label className="toggle">
                <input
                  type="checkbox"
                  role="switch"
                  checked={on}
                  disabled={item.locked || busy}
                  aria-label={`${on ? "Hide" : "Show"} ${item.label}`}
                  onChange={(e) => toggle(item.key, item.visible, e.target.checked)}
                />
                <span className="toggle-slider" />
              </label>
            </div>
          );
        })}
      </div>

      <div className="menu-actions">
        <button type="button" className="primary-button" onClick={() => void save()} disabled={busy || !dirty}>
          <Save size={16} /> {busy ? "Saving…" : "Save changes"}
        </button>
        <button type="button" className="secondary-button" onClick={() => setDrafts((all) => ({ ...all, [role]: {} }))} disabled={busy || !dirty}>
          Discard changes
        </button>
        <button type="button" className="secondary-button" onClick={() => void reset()} disabled={busy || view.is_default}>
          <RotateCcw size={16} /> Reset to default
        </button>
      </div>
    </section>
  );
}
