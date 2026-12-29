import { jsonError, jsonOk } from "@/lib/http";
import { isSafeId } from "@/lib/ids";
import { requireLead } from "@/lib/lead-auth";
import { removeTemplate } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function DELETE(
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
    const removed = await removeTemplate(id);
    if (!removed) {
      return jsonError("Not found", 404);
    }
    return jsonOk({ ok: true });
  } catch {
    return jsonError("Could not remove template", 500);
  }
}
