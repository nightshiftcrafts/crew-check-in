import { jsonError, jsonOk, publicFailure } from "@/lib/http";
import { isSafeId } from "@/lib/ids";
import { requireLead } from "@/lib/lead-auth";
import { clip, isStatus, LIMITS } from "@/lib/limits";
import { addMember, getCallout, removeMember, setMemberStatus, updateMember } from "@/lib/store";

export const dynamic = "force-dynamic";

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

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
    const callout = await getCallout(id);
    if (!callout) {
      return jsonError("Not found", 404);
    }
  } catch {
    return jsonError("Could not add person", 500);
  }
  const body = await readBody(request);
  if (!body) {
    return jsonError("Bad JSON", 400);
  }
  const name = clip(body.name, LIMITS.memberName);
  if (!name) {
    return jsonError("Name is required", 400);
  }
  try {
    const member = await addMember(id, {
      name,
      role: clip(body.role, LIMITS.memberRole),
      phone: clip(body.phone, LIMITS.memberPhone),
    });
    return jsonOk({ member }, 201);
  } catch (error) {
    return publicFailure(error, "Could not add person", { "Crew list is full": 429 });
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
  const body = await readBody(request);
  if (!body) {
    return jsonError("Bad JSON", 400);
  }
  const memberId = clip(body.memberId, 40);
  if (!isSafeId(memberId)) {
    return jsonError("memberId is required", 400);
  }

  try {
    if (body.name !== undefined || body.role !== undefined || body.phone !== undefined) {
      const name = clip(body.name, LIMITS.memberName);
      if (!name) {
        return jsonError("Name is required", 400);
      }
      const member = await updateMember({
        calloutId: id,
        memberId,
        name,
        role: clip(body.role, LIMITS.memberRole),
        phone: clip(body.phone, LIMITS.memberPhone),
      });
      if (!member) {
        return jsonError("Not found", 404);
      }
      if (body.status === undefined) {
        return jsonOk({ member });
      }
    }

    if (!isStatus(body.status)) {
      return jsonError("memberId and status are required", 400);
    }
    const note = body.note === undefined ? undefined : clip(body.note, LIMITS.memberNote);
    const eta = body.eta === undefined ? undefined : clip(body.eta, LIMITS.memberEta);
    const member = await setMemberStatus({
      calloutId: id,
      memberId,
      status: body.status,
      note,
      eta,
    });
    if (!member) {
      return jsonError("Not found", 404);
    }
    return jsonOk({ member });
  } catch {
    return jsonError("Could not update person", 500);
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
  const url = new URL(request.url);
  const memberId = clip(url.searchParams.get("memberId"), 40);
  if (!isSafeId(memberId)) {
    return jsonError("memberId is required", 400);
  }
  try {
    const removed = await removeMember(id, memberId);
    if (!removed) {
      return jsonError("Not found", 404);
    }
    return jsonOk({ ok: true });
  } catch {
    return jsonError("Could not remove person", 500);
  }
}
