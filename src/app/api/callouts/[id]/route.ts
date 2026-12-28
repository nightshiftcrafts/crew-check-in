import { jsonError, jsonOk } from "@/lib/http";
import { isSafeId, isSafeToken } from "@/lib/ids";
import { leadTokenFromRequest, requireLead } from "@/lib/lead-auth";
import { clip, LIMITS } from "@/lib/limits";
import { getCallout, getPublicCallout, updateCallout } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isSafeId(id)) {
    return jsonError("Not found", 404);
  }

  const leadHeader = leadTokenFromRequest(request);
  if (leadHeader) {
    const denied = await requireLead(request);
    if (denied) return denied;
    try {
      const callout = await getCallout(id);
      if (!callout) {
        return jsonError("Not found", 404);
      }
      return jsonOk({ callout });
    } catch {
      return jsonError("Could not load this callout", 500);
    }
  }

  const url = new URL(request.url);
  const memberToken = clip(url.searchParams.get("m"), 64);
  if (memberToken && !isSafeToken(memberToken)) {
    return jsonError("Not found", 404);
  }

  try {
    const callout = await getPublicCallout(id, memberToken);
    if (!callout) {
      return jsonError("Not found", 404);
    }
    if (memberToken && !callout.me) {
      return jsonError("This check-in link is not valid.", 404);
    }
    return jsonOk({ callout });
  } catch {
    return jsonError("Could not load this callout", 500);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = await requireLead(request);
  if (denied) return denied;

  const { id } = await context.params;
  if (!isSafeId(id)) {
    return jsonError("Not found", 404);
  }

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
  if (!jobName || !callTime || !location) {
    return jsonError("Job name, date/time, and location are required", 400);
  }

  try {
    const callout = await updateCallout(id, { jobName, callTime, location, notes });
    if (!callout) {
      return jsonError("Not found", 404);
    }
    return jsonOk({ callout });
  } catch {
    return jsonError("Could not update callout", 500);
  }
}
