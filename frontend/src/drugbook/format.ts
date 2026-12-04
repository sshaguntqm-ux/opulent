import type { BatchStatus } from "./types";

export const BATCH_LABEL: Record<BatchStatus, string> = { available: "Available", low_stock: "Low stock", expired: "Expired", quarantined: "Quarantined", recalled: "Recalled", depleted: "Depleted" };

export const BATCH_CLASS: Record<BatchStatus, string> = {
  available: "status-completed", low_stock: "status-pending", expired: "status-rejected", quarantined: "status-pending", recalled: "status-suspended", depleted: "status-upcoming",
};

export const TREATMENT_LABEL: Record<string, string> = {
  draft: "Draft", pending_approval: "Pending doctor approval", approved: "Ready for administration", rejected: "Rejected", active: "In progress", completed: "Completed", cancelled: "Cancelled",
};
export const TREATMENT_CLASS: Record<string, string> = {
  draft: "status-upcoming", pending_approval: "status-pending", approved: "status-pending", rejected: "status-rejected", active: "status-pending", completed: "status-completed", cancelled: "status-suspended",
};

export const LEDGER_TYPES = [
  "STOCK_RECEIVED", "MEDICINE_ADMINISTERED", "STOCK_ADJUSTMENT_INCREASE", "STOCK_ADJUSTMENT_DECREASE", "STOCK_EXPIRED", "STOCK_DAMAGED", "STOCK_DISPOSED", "TRANSACTION_REVERSAL", "BATCH_QUARANTINED", "BATCH_RELEASED", "BATCH_RECALLED",
];

export const typeLabel = (t: string) => t.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

export const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/0+$/, "").replace(/\.$/, ""));

export const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(16).slice(2)}`);

export const REPORTS = [
  ["stock", "Medicine Stock"], ["batch-stock", "Batch-wise Stock"], ["received", "Stock Received"], ["usage", "Medicine Usage"], ["patient-wise", "Patient-wise Medicine"], ["nurse-wise", "Nurse-wise Administration"],
  ["doctor-wise", "Doctor-wise Approved Treatment"], ["expiry", "Expiry"], ["low-stock", "Low Stock"], ["recalled", "Recalled Batch"], ["transactions", "Drugbook Transactions"], ["adjustments", "Adjustments and Reversals"],
] as const;
