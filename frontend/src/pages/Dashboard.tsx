
import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  Users,
  ClipboardList,
  Stethoscope,
  FileText,
  Pill,
  Clock,
  CalendarDays,
  HeartPulse,
  Building2,
  Syringe,
  type LucideIcon,
} from "lucide-react";
import { errorMessage, request } from "../api/client";
import type { RoleCode } from "../api/types";
import type {
  AdminDashboard,
  AppointmentRow,
  DoctorDashboard,
  NurseDashboard,
  PatientDashboard,
  SuperAdminDashboard,
} from "../api/dashboard-types";
import { useAuth } from "../auth/auth-context";
import { primaryRole, roleLabel } from "../auth/roles";

type Color = "teal" | "blue" | "purple" | "orange";
interface Stat { title: string; value: number | string; note: string; icon: LucideIcon; color: Color }

const DASHBOARD_PATH: Record<RoleCode, string> = {
  super_admin: "/dashboard/super-admin",
  admin: "/dashboard/admin",
  doctor: "/dashboard/doctor",
  nurse: "/dashboard/nurse",
  patient: "/dashboard/patient",
};

const pad = (n: number) => String(n).padStart(2, "0");
const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Not scheduled";
const badge = (status: string) =>
  ["completed", "sent", "approved", "active"].includes(status)
    ? "status-completed"
    : ["arrived", "in_progress", "waiting", "pending_approval", "planned"].includes(status)
      ? "status-pending"
      : "status-upcoming";
const label = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const pname = (p?: { given_name: string; family_name: string }) => (p ? `${p.given_name} ${p.family_name}` : "Patient");
const initialsOf = (name: string) =>
  name.split(" ").map((w) => w[0] ?? "").join("").slice(0, 2).toUpperCase();
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

function Panel({ title, subtitle, className, children }: { title: string; subtitle: string; className: string; children: ReactNode }) {
  return (
    <section className={`dashboard-panel ${className}`}>
      <div className="panel-heading">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="queue-description">{text}</p>;
}

function Appointments({ rows }: { rows: AppointmentRow[] }) {
  if (!rows.length) return <Empty text="No upcoming appointments." />;
  return (
    <>
      {rows.map((a) => (
        <div className="appointment-item" key={a.id}>
          <div className="appointment-time">
            <Clock size={15} />
            <strong>{when(a.scheduled_start)}</strong>
          </div>
          <div className="appointment-patient">
            <div className="patient-avatar">{initialsOf(pname(a.patients))}</div>
            <div>
              <strong>{pname(a.patients)}</strong>
              <span>{a.appointment_type ?? "Appointment"}</span>
            </div>
          </div>
          <span className={`status-badge ${badge(a.status)}`}>{label(a.status)}</span>
        </div>
      ))}
    </>
  );
}

interface Rendered { stats: Stat[]; main: ReactNode; side: ReactNode; extra?: ReactNode }

function renderSuperAdmin(d: SuperAdminDashboard): Rendered {
  const t = d.totals;
  return {
    stats: [
      { title: "Organisations", value: t.organisations, note: "On the platform", icon: Building2, color: "teal" },
      { title: "Clinics", value: t.clinics, note: "Across all organisations", icon: Stethoscope, color: "blue" },
      { title: "Admins", value: t.admins, note: "Clinic administrators", icon: Users, color: "purple" },
      { title: "Patients", value: t.patients, note: `${t.doctors} doctors · ${t.nurses} nurses`, icon: HeartPulse, color: "orange" },
    ],
    main: (
      <Panel title="Organisations" subtitle="Platform organisations and their users" className="appointments-panel">
        {d.organisations.length === 0 && <Empty text="No organisations yet." />}
        {d.organisations.map((o) => (
          <div className="appointment-item" key={o.id}>
            <div className="appointment-patient">
              <div className="patient-avatar">{initialsOf(o.name)}</div>
              <div>
                <strong>{o.name}</strong>
                <span>{o.clinics} clinics · {o.admins} admins · {o.doctors} doctors · {o.nurses} nurses · {o.patients} patients</span>
              </div>
            </div>
            <span className={`status-badge ${badge(o.status)}`}>{label(o.status)}</span>
          </div>
        ))}
      </Panel>
    ),
    side: (
      <section className="dashboard-panel queue-panel">
        <div className="panel-heading">
          <div>
            <h3>Super Admins</h3>
            <p>Platform-level accounts</p>
          </div>
          <Users size={22} className="panel-icon" />
        </div>
        <div className="queue-number">{pad(t.super_admins)}</div>
        <p className="queue-description">Accounts with platform-wide access.</p>
      </section>
    ),
    extra: (
      <Panel title="Recent activity" subtitle="Latest platform events" className="activity-panel">
        {d.recent_activity.length === 0 && <Empty text="No activity recorded yet." />}
        {d.recent_activity.map((a, i) => (
          <div className="appointment-item" key={`${a.occurred_at}-${i}`}>
            <div className="appointment-time"><Clock size={15} /><strong>{when(a.occurred_at)}</strong></div>
            <div className="appointment-patient"><div><strong>{label(a.action.replace(/\./g, " "))}</strong><span>{a.actor ?? "System"}</span></div></div>
          </div>
        ))}
      </Panel>
    ),
  };
}

function renderAdmin(d: AdminDashboard): Rendered {
  const t = d.totals;
  return {
    stats: [
      { title: "Doctors", value: t.doctors, note: "In your clinics", icon: Stethoscope, color: "teal" },
      { title: "Nurses", value: t.nurses, note: "In your clinics", icon: Syringe, color: "blue" },
      { title: "Patients", value: t.patients, note: "Registered patients", icon: Users, color: "purple" },
      { title: "Pending approvals", value: t.pending_professional_approvals, note: "Professional profiles to review", icon: Activity, color: "orange" },
    ],
    main: (
      <Panel title="Your clinics" subtitle="Staff, patients and recent activity" className="appointments-panel">
        {d.clinics.map((c) => (
          <div className="appointment-item" key={c.clinic.id}>
            <div className="appointment-patient">
              <div className="patient-avatar">{initialsOf(c.clinic.name)}</div>
              <div>
                <strong>{c.clinic.name}</strong>
                <span>
                  {c.doctors.total} doctors · {c.nurses.total} nurses ({c.doctors.invited + c.nurses.invited} invited) · {c.patients.total} patients
                </span>
                <span>
                  Last 30 days: {c.activity_last_30_days.appointments} appointments · {c.activity_last_30_days.prescriptions} prescriptions · {c.activity_last_30_days.treatment_sessions} sessions
                </span>
              </div>
            </div>
            <span className={`status-badge ${badge(c.clinic.status)}`}>{label(c.clinic.status)}</span>
          </div>
        ))}
      </Panel>
    ),
    side: (
      <section className="dashboard-panel queue-panel">
        <div className="panel-heading">
          <div>
            <h3>Pending approvals</h3>
            <p>Doctors and nurses awaiting review</p>
          </div>
          <Stethoscope size={22} className="panel-icon" />
        </div>
        <div className="queue-number">{pad(t.pending_professional_approvals)}</div>
        <p className="queue-description">
          {t.active_staff} active staff · {t.invited_staff} invited and not yet activated.
        </p>
      </section>
    ),
  };
}

function renderDoctor(d: DoctorDashboard): Rendered {
  const upcoming = d.appointments.upcoming;
  const rxTotal = sum(d.prescriptions.by_status);
  return {
    stats: [
      { title: "Assigned patients", value: d.assigned_patients.total, note: "Active assignments", icon: Users, color: "teal" },
      { title: "Waiting in clinic queue", value: d.clinical_activity.waiting_in_clinic_queue, note: "Awaiting consultation", icon: Stethoscope, color: "blue" },
      { title: "Upcoming appointments", value: upcoming.length, note: "Next scheduled visits", icon: CalendarDays, color: "purple" },
      { title: "Prescriptions", value: rxTotal, note: `${sum(d.treatment_plans.by_status)} treatment plans`, icon: Pill, color: "orange" },
    ],
    main: (
      <Panel title="Upcoming appointments" subtitle="Your assigned patients' next visits" className="appointments-panel">
        <Appointments rows={upcoming} />
      </Panel>
    ),
    side: (
      <section className="dashboard-panel queue-panel">
        <div className="panel-heading">
          <div>
            <h3>My queue</h3>
            <p>Patients assigned to you now</p>
          </div>
          <Stethoscope size={22} className="panel-icon" />
        </div>
        <div className="queue-number">{pad(d.clinical_activity.my_queue.length)}</div>
        <p className="queue-description">
          {d.clinical_activity.my_queue.length
            ? d.clinical_activity.my_queue.map((q) => pname(q.patients)).join(", ")
            : "No patients are currently assigned to you."}
        </p>
      </section>
    ),
  };
}

function renderNurse(d: NurseDashboard): Rendered {
  return {
    stats: [
      { title: "Assigned patients", value: d.assigned_patients.total, note: "In your open sessions", icon: Users, color: "teal" },
      { title: "My open sessions", value: d.nursing_tasks.my_open_sessions, note: "Planned or in progress", icon: Syringe, color: "blue" },
      { title: "Unassigned tasks", value: d.nursing_tasks.unassigned_planned_in_clinic, note: "Planned sessions in clinic", icon: ClipboardList, color: "purple" },
      { title: "Administrations", value: d.medication_administration.entries_last_7_days, note: "Last 7 days", icon: Pill, color: "orange" },
    ],
    main: (
      <Panel title="Treatment sessions" subtitle="Your open sessions" className="appointments-panel">
        {d.treatment_sessions.open.length === 0 && <Empty text="No open treatment sessions." />}
        {d.treatment_sessions.open.map((s) => (
          <div className="appointment-item" key={s.id}>
            <div className="appointment-time"><Clock size={15} /><strong>{when(s.started_at)}</strong></div>
            <div className="appointment-patient">
              <div className="patient-avatar">{initialsOf(pname(s.patient))}</div>
              <div><strong>{pname(s.patient)}</strong><span>Treatment session</span></div>
            </div>
            <span className={`status-badge ${badge(s.status)}`}>{label(s.status)}</span>
          </div>
        ))}
      </Panel>
    ),
    side: (
      <section className="dashboard-panel queue-panel">
        <div className="panel-heading">
          <div>
            <h3>Medication administration</h3>
            <p>Drugbook entries you recorded</p>
          </div>
          <Pill size={22} className="panel-icon" />
        </div>
        <div className="queue-number">{pad(d.medication_administration.entries_last_7_days)}</div>
        <p className="queue-description">Entries recorded in the last 7 days.</p>
      </section>
    ),
  };
}

function renderPatient(d: PatientDashboard): Rendered {
  const meds = d.medications;
  return {
    stats: [
      { title: "Allergies", value: d.allergies.length, note: "Recorded allergies", icon: Activity, color: "orange" },
      { title: "Conditions", value: d.conditions.length, note: "Recorded conditions", icon: HeartPulse, color: "teal" },
      { title: "Current medications", value: meds.length, note: "Active medications", icon: Pill, color: "blue" },
      { title: "Upcoming appointments", value: d.appointments.upcoming.length, note: "Scheduled visits", icon: CalendarDays, color: "purple" },
    ],
    main: (
      <Panel title="Upcoming appointments" subtitle="Your next visits" className="appointments-panel">
        <Appointments rows={d.appointments.upcoming} />
      </Panel>
    ),
    side: (
      <section className="dashboard-panel queue-panel">
        <div className="panel-heading">
          <div>
            <h3>Medical information</h3>
            <p>{d.onboarding.completed ? "Onboarding complete" : "Onboarding incomplete"}</p>
          </div>
          <FileText size={22} className="panel-icon" />
        </div>
        <div className="queue-number">{pad(d.medical_reports.total)}</div>
        <p className="queue-description">Medical reports on file. Record no.&nbsp;{d.profile.medical_record_number}.</p>
      </section>
    ),
    extra: (
      <Panel title="Prescriptions" subtitle="Approved and sent prescriptions" className="activity-panel">
        {d.prescriptions.length === 0 && <Empty text="No prescriptions yet." />}
        {d.prescriptions.map((p) => (
          <div className="appointment-item" key={p.id}>
            <div className="appointment-patient">
              <div>
                <strong>{p.prescription_items.map((i) => i.medication_name).join(", ") || "Prescription"}</strong>
                <span>{p.prescribed_at ? when(p.prescribed_at) : "Date pending"}</span>
              </div>
            </div>
            <span className={`status-badge ${badge(p.status)}`}>{label(p.status)}</span>
          </div>
        ))}
      </Panel>
    ),
  };
}

export default function Dashboard() {
  const { user } = useAuth();
  const [view, setView] = useState<Rendered | null>(null);
  const [error, setError] = useState("");

  const role: RoleCode = user ? primaryRole(user) : "patient";

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<unknown>(DASHBOARD_PATH[role]);
        if (cancelled) return;
        const render = {
          super_admin: () => renderSuperAdmin(data as SuperAdminDashboard),
          admin: () => renderAdmin(data as AdminDashboard),
          doctor: () => renderDoctor(data as DoctorDashboard),
          nurse: () => renderNurse(data as NurseDashboard),
          patient: () => renderPatient(data as PatientDashboard),
        }[role];
        setView(render());
        setError("");
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [role]);

  if (!user) return null;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  // The sidebar, header and footer now come from the shared AppLayout.
  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <h1>{greeting}, {user.given_name}!</h1>
          <p>
            {roleLabel(role)} workspace
            {user.roles[0] && role !== "super_admin" ? ` · ${user.roles[0].clinic_name}` : ""}
          </p>
        </div>

        <div className="today-date">
          <CalendarDays size={17} />
          <span>{new Date().toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}</span>
        </div>
      </div>

      {error && (
        <div className="form-message" role="alert">
          {error}
        </div>
      )}

      {!view && !error && <p className="field-hint" role="status">Loading dashboard…</p>}

      {view && (
        <>
          <section className="dashboard-stats">
            {view.stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <div className="stat-card" key={stat.title}>
                  <div className={`stat-icon ${stat.color}`}>
                    <Icon size={22} />
                  </div>

                  <p>{stat.title}</p>
                  <h2>{typeof stat.value === "number" ? pad(stat.value) : stat.value}</h2>
                  <span>{stat.note}</span>
                </div>
              );
            })}
          </section>

          <div className="dashboard-grid">
            {view.main}
            {view.side}
          </div>

          {view.extra}
        </>
      )}
    </>
  );
}
