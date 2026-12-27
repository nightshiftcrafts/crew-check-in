import { jsonError, jsonOk, publicFailure } from "@/lib/http";
import { isSafeId } from "@/lib/ids";
import { clip, isStatus, LIMITS } from "@/lib/limits";
import { getCallout, rsvp } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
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
    return jsonError("Could not save reply", 500);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Bad JSON", 400);
  }

  const status = body.status;
  if (!isStatus(status) || status === "pending") {
    return jsonError("Pick I'm In or Can't Make It", 400);
  }

  const memberId = clip(body.memberId, 40);
  const name = clip(body.name, LIMITS.memberName);
  const note = clip(body.note, LIMITS.memberNote);

  if (memberId && !isSafeId(memberId)) {
    return jsonError("Bad member", 400);
  }
  if (!memberId && !name) {
    return jsonError("Pick or type your name", 400);
  }

  try {
    const member = await rsvp({
      calloutId: id,
      memberId: memberId || undefined,
      name: name || undefined,
      status,
      note,
    });
    if (!member) {
      return jsonError("Could not save reply", 404);
    }
    return jsonOk({ member });
  } catch (error) {
    return publicFailure(error, "Could not save reply", { "Crew list is full": 429 });
  }
}
