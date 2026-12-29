import { statusLabel } from "./status";
import type { CalloutDetail, Member, MemberStatus } from "./types";

export const LATE_ETAS = ["+10 min", "+15 min", "+30 min", "+45 min"] as const;

export type LateEta = (typeof LATE_ETAS)[number];

export function isLateEta(value: string): value is LateEta {
  return (LATE_ETAS as readonly string[]).includes(value);
}

export function shortStatus(status: MemberStatus): string {
  if (status === "in") return "In";
  if (status === "late") return "Late";
  if (status === "out") return "Out";
  return "Pending";
}

export function formatClock(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function formatCheckInStamp(status: MemberStatus, repliedAt: string | null): string {
  const label = shortStatus(status);
  const clock = formatClock(repliedAt);
  if (!clock || status === "pending") return label;
  return `${label} · ${clock}`;
}

export function smsHref(phone: string, body: string): string {
  const dest = phone.replace(/[^\d+]/g, "");
  const encoded = encodeURIComponent(body);
  return dest ? `sms:${dest}?body=${encoded}` : `sms:?body=${encoded}`;
}

export function calloutSummaryText(detail: CalloutDetail): string {
  const counts = {
    confirmed: detail.members.filter((member) => member.status === "in").length,
    late: detail.members.filter((member) => member.status === "late").length,
    out: detail.members.filter((member) => member.status === "out").length,
    pending: detail.members.filter((member) => member.status === "pending").length,
  };
  const lines = [
    detail.jobName,
    `${detail.callTime} · ${detail.location}`,
    `Confirmed ${counts.confirmed} · Late ${counts.late} · Out ${counts.out} · Pending ${counts.pending} · ${detail.members.length} crew`,
  ];
  for (const member of detail.members) {
    lines.push(memberSummaryLine(member));
  }
  return lines.join("\n");
}

function memberSummaryLine(member: Member): string {
  const parts = [member.name, formatCheckInStamp(member.status, member.repliedAt)];
  if (member.status === "late" && member.eta) parts.push(member.eta);
  if (member.note) parts.push(member.note);
  if (member.status === "pending") parts[1] = statusLabel(member.status);
  return parts.join(" — ");
}
