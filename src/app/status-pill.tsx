import { statusClass, statusLabel } from "@/lib/status";
import type { MemberStatus } from "@/lib/types";

export function StatusPill({ status }: { status: MemberStatus }) {
  return (
    <span className={`pill ${statusClass(status)}`}>
      <span className="pill-dot" aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
}
