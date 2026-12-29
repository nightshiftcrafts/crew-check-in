import { jsonError, jsonOk, publicFailure } from "@/lib/http";
import { isSafeId } from "@/lib/ids";
import { requireLead } from "@/lib/lead-auth";
import { clip, LIMITS } from "@/lib/limits";
import { removeRosterPerson, saveRosterPerson } from "@/lib/store";

export const dynamic = "force-dynamic";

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

  const name = clip(body.name, LIMITS.memberName);
  if (!name) {
    return jsonError("Name is required", 400);
  }

  try {
    const person = await saveRosterPerson({
      id,
      name,
      role: clip(body.role, LIMITS.memberRole),
      phone: clip(body.phone, LIMITS.memberPhone),
    });
    return jsonOk({ person });
  } catch (error) {
    return publicFailure(error, "Could not update crew member", { "Not found": 404 });
  }
}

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
    const removed = await removeRosterPerson(id);
    if (!removed) {
      return jsonError("Not found", 404);
    }
    return jsonOk({ ok: true });
  } catch {
    return jsonError("Could not remove crew member", 500);
  }
}
