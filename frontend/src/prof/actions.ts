export type ProfDecision = "approve" | "reject" | "suspend" | "reactivate";

export const ACTION_LABEL: Record<ProfDecision, string> = { approve: "Accept", reject: "Reject", suspend: "Suspend", reactivate: "Reactivate" };

export function availableActions(a: { approve: boolean; reject: boolean; suspend: boolean; reactivate: boolean }): ProfDecision[] {
  return (["approve", "reject", "suspend", "reactivate"] as ProfDecision[]).filter((k) => a[k]);
}
