import { jsonError, jsonOk, publicFailure } from "@/lib/http";
import { requireLead } from "@/lib/lead-auth";
import { clip, LIMITS } from "@/lib/limits";
import { listTemplates, saveTemplate } from "@/lib/store";
import type { CrewDraft } from "@/lib/types";

export const dynamic = "force-dynamic";

function parseCrewDrafts(value: unknown): CrewDraft[] {
  if (!Array.isArray(value)) return [];
  const crew: CrewDraft[] = [];
  for (const item of value.slice(0, LIMITS.maxMembers)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const name = clip(row.name, LIMITS.memberName);
    if (!name) continue;
    crew.push({
      name,
      role: clip(row.role, LIMITS.memberRole),
      phone: clip(row.phone, LIMITS.memberPhone),
    });
  }
  return crew;
}

export async function GET(request: Request) {
  const denied = await requireLead(request);
  if (denied) return denied;
  try {
    const templates = await listTemplates();
    return jsonOk({ templates });
  } catch {
    return jsonError("Could not load templates", 500);
  }
}

export async function POST(request: Request) {
  const denied = await requireLead(request);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Bad JSON", 400);
  }

  const name = clip(body.name, LIMITS.templateName);
  const jobName = clip(body.jobName, LIMITS.jobName);
  const callTime = clip(body.callTime, LIMITS.callTime);
  const location = clip(body.location, LIMITS.location);
  const notes = clip(body.notes, LIMITS.notes);
  if (!name || !jobName || !callTime || !location) {
    return jsonError("Template name, job, time, and location are required", 400);
  }

  try {
    const template = await saveTemplate({
      name,
      jobName,
      callTime,
      location,
      notes,
      crew: parseCrewDrafts(body.crew),
    });
    return jsonOk({ template }, 201);
  } catch (error) {
    return publicFailure(error, "Could not save template", { "Too many templates": 429 });
  }
}
