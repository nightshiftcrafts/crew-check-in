import { jsonError, jsonOk } from "@/lib/http";
import { isSafeId, isSafeToken } from "@/lib/ids";
import { leadTokenFromRequest, requireLead } from "@/lib/lead-auth";
import { clip } from "@/lib/limits";
import { getCallout, getPublicCallout } from "@/lib/store";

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
