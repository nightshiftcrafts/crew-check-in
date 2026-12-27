import { jsonError, jsonOk, publicFailure } from "@/lib/http";
import { requireLead } from "@/lib/lead-auth";
import { clip, LIMITS } from "@/lib/limits";
import { createCallout, listCallouts } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await requireLead(request);
  if (denied) return denied;
  try {
    const callouts = await listCallouts();
    return jsonOk({ callouts });
  } catch {
    return jsonError("Could not load callouts", 500);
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

  const jobName = clip(body.jobName, LIMITS.jobName);
  const callTime = clip(body.callTime, LIMITS.callTime);
  const location = clip(body.location, LIMITS.location);
  const notes = clip(body.notes, LIMITS.notes);
  const crewText = clip(body.crewText, LIMITS.crewPaste);

  if (!jobName || !callTime || !location) {
    return jsonError("Job name, date/time, and location are required", 400);
  }

  try {
    const callout = await createCallout({ jobName, callTime, location, notes, crewText });
    return jsonOk({ callout }, 201);
  } catch (error) {
    return publicFailure(error, "Could not create callout", { "Too many callouts": 429 });
  }
}
