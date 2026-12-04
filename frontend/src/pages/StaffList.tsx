import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { formatDay } from "../clinic/format";
import { VERIFICATION_LABEL, accountLabel } from "../prof/format";
import ProfStatusBadge from "../prof/ProfStatusBadge";
import type { Profession, StaffList, StaffListItem } from "../prof/types";
import StaffDetailPage from "./StaffDetail";

const PAGE_SIZE = 10;

interface TableProps {
  items: StaffListItem[];
  label: string;
  onView: (u: StaffListItem) => void;
}

/** Doctors/Nurses with their three separate statuses. Presentational. */
export function StaffTable({ items, label, onView }: TableProps) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>{label} Name</th>
            <th>Email</th>
            <th>Mobile Number</th>
            <th>Professional Status</th>
            <th>Verification Status</th>
            <th>Account Status</th>
            <th>Created Date</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {items.map((u) => (
            <tr key={u.id}>
              <td><button type="button" className="link-button" onClick={() => onView(u)}>{u.name}</button></td>
              <td>{u.email}</td>
              <td>{u.phone ?? "—"}</td>
              <td><ProfStatusBadge status={u.status} /></td>
              <td>{VERIFICATION_LABEL[u.verification_status]}</td>
              <td>{accountLabel(u.account_status)}</td>
              <td>{formatDay(u.created_at)}</td>
              <td className="cell-actions"><button type="button" className="secondary-button small" onClick={() => onView(u)}>View</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ACCOUNT_OPTIONS = [["", "All account statuses"], ["active", "Active"], ["invited", "Invited"], ["inactive", "Inactive"], ["suspended", "Suspended"]];
const VERIFY_OPTIONS = [["", "All verification statuses"], ["incomplete", "Not submitted"], ["pending_verification", "Pending"], ["verified", "Verified"], ["rejected", "Rejected"]];

function StaffListPage({ profession }: { profession: Profession }) {
  const label = profession === "doctor" ? "Doctor" : "Nurse";
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [account, setAccount] = useState("");
  const [verification, setVerification] = useState("");
  const [page, setPage] = useState(1);
  const reload = 0;
  const navigate = useNavigate();
  const [result, setResult] = useState<{ key: string; data?: StaffList; error?: string } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const key = JSON.stringify({ profession, search, account, verification, page, reload });
  const loading = result?.key !== key;
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const qs = new URLSearchParams({ role: profession, page: String(page), limit: String(PAGE_SIZE) });
      if (search) qs.set("search", search);
      if (account) qs.set("account_status", account);
      if (verification) qs.set("verification_status", verification);
      try {
        const { data } = await request<StaffList>(`/clinic-staff?${qs.toString()}`);
        if (!cancelled) setResult({ key, data });
      } catch (err) {
        if (!cancelled) setResult({ key, error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [key, profession, search, account, verification, page]);

  const data = result?.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <h1>{label} List</h1>
          <p>{label}s of your clinic and the status of their professional verification.</p>
        </div>
      </div>
      <section className="dashboard-panel">
        <div className="list-toolbar">
          <div className="dashboard-search list-search">
            <Search size={18} />
            <input placeholder={`Search by name or email…`} aria-label={`Search ${label.toLowerCase()}s`} value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
          </div>
          <select className="form-select" aria-label="Account status" value={account} onChange={(e) => { setAccount(e.target.value); setPage(1); }}>
            {ACCOUNT_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select className="form-select" aria-label="Verification status" value={verification} onChange={(e) => { setVerification(e.target.value); setPage(1); }}>
            {VERIFY_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {result?.error && <div className="form-message" role="alert">{result.error}</div>}
        {loading && !data && <p className="field-hint" role="status">Loading…</p>}
        {data && (
          <>
            {data.items.length === 0 ? <p className="queue-description">No {label.toLowerCase()}s match these filters.</p> : <StaffTable items={data.items} label={label} onView={(u) => navigate(`/admin/${profession}s/${u.id}`)} />}
            <div className="pagination">
              <span className="cell-sub">{data.total} {label.toLowerCase()}{data.total === 1 ? "" : "s"}{loading ? " · updating…" : ""}</span>
              <div>
                <button type="button" className="secondary-button small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                <span className="page-indicator">Page {page} of {pages}</span>
                <button type="button" className="secondary-button small" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}

function StaffPage({ profession }: { profession: Profession }) {
  const { pathname } = useLocation();
  const id = pathname.slice(`/admin/${profession}s`.length).split("/").filter(Boolean)[0];
  return id ? <StaffDetailPage id={id} profession={profession} /> : <StaffListPage profession={profession} />;
}

export const DoctorList = () => <StaffPage profession="doctor" />;
export const NurseList = () => <StaffPage profession="nurse" />;
