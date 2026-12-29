import { jsonError, jsonOk, publicFailure } from "@/lib/http";
import { isSafeId } from "@/lib/ids";
import { requireLead } from "@/lib/lead-auth";
import { duplicateCallout } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = await requireLead(request);
  if (denied) return denied;

  const { id } = await context.params;
  if (!isSafeId(id)) {
    return jsonError("Not found", 404);
  }

  try {
    const callout = await duplicateCallout(id);
    if (!callout) {
      return jsonError("Not found", 404);
    }
    return jsonOk({ callout }, 201);
  } catch (error) {
    return publicFailure(error, "Could not duplicate callout", { "Too many callouts": 429 });
  }
}
