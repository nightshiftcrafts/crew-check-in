import type { MemberStatus } from "./types";

export function statusLabel(status: MemberStatus): string {
  if (status === "in") return "Confirmed";
  if (status === "late") return "Running Late";
  if (status === "out") return "Can't Make It";
  return "Pending / No Reply";
}

export function statusClass(status: MemberStatus): string {
  if (status === "in") return "in";
  if (status === "late") return "late";
  if (status === "out") return "out";
  return "pending";
}
