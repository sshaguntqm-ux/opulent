import type { Decision } from "./types";

export interface Action {
  kind: Decision;
  label: string;
}

/** Decisions that are valid for a status (the backend validates every one again). */
export const actionsFor = (status: string): Action[] =>
  status === "pending_approval"
    ? [{ kind: "approve", label: "Approve" }, { kind: "reject", label: "Reject" }]
    : status === "approved"
      ? [{ kind: "suspend", label: "Suspend" }]
      : status === "suspended"
        ? [{ kind: "reactivate", label: "Reactivate" }]
        : [];

