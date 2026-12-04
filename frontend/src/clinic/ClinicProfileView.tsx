import type { ReactNode } from "react";
import { facilityLabel } from "./format";
import type { ClinicProfile } from "./types";

const show = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? "—" : String(v));

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="dashboard-panel section-card">
      <div className="panel-heading"><div><h3>{title}</h3></div></div>
      <dl className="kv-grid">{children}</dl>
    </section>
  );
}

function Item({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="kv-item">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** Read-only sections A–D of a clinic application. */
export default function ClinicProfileView({ profile: p }: { profile: ClinicProfile }) {
  return (
    <>
      <Section title="A. Organization Details">
        <Item label="Organization / Clinic name" value={show(p.name)} />
        <Item label="Organization type" value={facilityLabel(p.facility_type)} />
        <Item label="Registration number" value={show(p.registration_number)} />
        <Item label="Clinic licence number" value={show(p.license_number)} />
        <Item label="Year of establishment" value={show(p.established_year)} />
        <Item label="Organization email" value={show(p.email)} />
        <Item label="Official contact number" value={show(p.phone)} />
        <Item label="Website" value={show(p.website)} />
      </Section>

      <Section title="B. Clinic Address">
        <Item label="Address line 1" value={show(p.address_line1)} />
        <Item label="Address line 2" value={show(p.address_line2)} />
        <Item label="Country" value={show(p.country_code)} />
        <Item label="State" value={show(p.state_region)} />
        <Item label="City" value={show(p.city)} />
        <Item label="District" value={show(p.district)} />
        <Item label="Postal code" value={show(p.postal_code)} />
      </Section>

      <Section title="C. Authorized Person / Clinic Owner">
        <Item label="Full name" value={show(p.owner_name)} />
        <Item label="Designation" value={show(p.owner_designation)} />
        <Item label="Email address" value={show(p.owner_email)} />
        <Item label="Contact number" value={show(p.owner_phone)} />
      </Section>

      <Section title="D. Clinic Information">
        <Item label="Number of doctors" value={show(p.doctor_count)} />
        <Item label="Number of nurses" value={show(p.nurse_count)} />
        <Item label="Number of beds" value={show(p.bed_count)} />
        <Item label="Departments" value={p.departments?.length ? p.departments.join(", ") : "—"} />
        <Item label="Description" value={show(p.description)} />
      </Section>
    </>
  );
}
