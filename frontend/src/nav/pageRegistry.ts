import type { ComponentType } from "react";
import Dashboard from "../pages/Dashboard";
import ClinicOnboarding from "../pages/ClinicOnboarding";
import ClinicStatus from "../pages/ClinicStatus";
import OrganizationClinic from "../pages/OrganizationClinic";
import RoleMenuManagement from "../pages/RoleMenuManagement";
import { AddDoctor, AddNurse } from "../pages/AddStaff";
import { DoctorList, NurseList } from "../pages/StaffList";
import AddPatient from "../pages/AddPatient";
import PatientList from "../pages/PatientList";
import PatientIntake from "../pages/PatientIntake";
import DoctorPatients from "../pages/DoctorPatients";
import MedicalScreening from "../pages/MedicalScreening";
import ConsentForms from "../pages/ConsentForms";
import ScreeningReview from "../pages/ScreeningReview";
import ScreeningSetup from "../pages/ScreeningSetup";
import ConsentManagement from "../pages/ConsentManagement";
import MedicineList from "../pages/MedicineList";
import MedicineStock from "../pages/MedicineStock";
import StockReceived from "../pages/StockReceived";
import BatchManagement from "../pages/BatchManagement";
import DrugbookLedger from "../pages/DrugbookLedger";
import { ExpiryManagement, LowStockAlerts } from "../pages/StockAlerts";
import StockReports from "../pages/StockReports";
import { AdminTreatments, DoctorTreatments, MyTreatments, NurseAdministration } from "../pages/Treatments";
import AvailableMedicines from "../pages/AvailableMedicines";
import { AdministrationHistory, PatientMedicineHistory } from "../pages/AdministrationHistory";
import ProfessionalProfile from "../pages/ProfessionalProfile";
import { DoctorVerification, NurseVerification } from "../pages/ProfessionalVerification";

/**
 * Pages that exist, by menu key. The backend decides WHICH entries a user may have;
 * this only maps an allowed, implemented entry to its component.
 */
export const PAGES: Record<string, ComponentType> = {
  dashboard: Dashboard,
  role_menus: RoleMenuManagement,
  clinic_onboarding: ClinicOnboarding,
  clinic_profile: ClinicStatus,
  organisations: OrganizationClinic,
  add_doctor: AddDoctor,
  doctor_list: DoctorList,
  add_nurse: AddNurse,
  nurse_list: NurseList,
  professional_profile: ProfessionalProfile,
  add_patient: AddPatient,
  patient_list: PatientList,
  my_profile: PatientIntake,
  my_patients: DoctorPatients,
  medicine_list: MedicineList,
  add_medicine: MedicineList,
  medicine_stock: MedicineStock,
  stock_received: StockReceived,
  batch_management: BatchManagement,
  drugbook_ledger: DrugbookLedger,
  low_stock: LowStockAlerts,
  expiry_management: ExpiryManagement,
  stock_reports: StockReports,
  admin_treatments: AdminTreatments,
  doctor_treatments: DoctorTreatments,
  medicine_administration: NurseAdministration,
  my_treatments: MyTreatments,
  available_medicines: AvailableMedicines,
  administration_history: AdministrationHistory,
  medicine_history: PatientMedicineHistory,
  medical_screening: MedicalScreening,
  consent_forms: ConsentForms,
  screening_review: ScreeningReview,
  screening_setup: ScreeningSetup,
  consent_management: ConsentManagement,
  doctor_verification: DoctorVerification,
  nurse_verification: NurseVerification,
};
