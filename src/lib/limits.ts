export const LIMITS = {
  jobName: 120,
  callTime: 80,
  location: 160,
  notes: 500,
  memberName: 80,
  memberRole: 80,
  memberPhone: 40,
  memberNote: 160,
  memberEta: 20,
  crewPaste: 4000,
  templateName: 80,
  maxCallouts: 40,
  maxMembers: 120,
  maxRoster: 200,
  maxTemplates: 40,
} as const;

export function clip(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export function parseCrewList(text: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const part of text.split(/[\n,]+/)) {
    const name = part.trim().slice(0, LIMITS.memberName);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names;
}

export function isStatus(value: unknown): value is "pending" | "in" | "late" | "out" {
  return value === "pending" || value === "in" || value === "late" || value === "out";
}
