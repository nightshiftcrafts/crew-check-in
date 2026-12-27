import { isSafeId } from "@/lib/ids";
import { clip, isStatus, LIMITS } from "@/lib/limits";
import { getCallout, rsvp } from "@/lib/store";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isSafeId(id)) {
    return Response.json({ error: "Not found" }, { status: 404, headers: noStore });
  }
  const callout = await getCallout(id);
  if (!callout) {
    return Response.json({ error: "Not found" }, { status: 404, headers: noStore });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Bad JSON" }, { status: 400, headers: noStore });
  }

  const status = body.status;
  if (!isStatus(status) || status === "pending") {
    return Response.json({ error: "Pick I'm In or Can't Make It" }, { status: 400, headers: noStore });
  }

  const memberId = clip(body.memberId, 40);
  const name = clip(body.name, LIMITS.memberName);
  const note = clip(body.note, LIMITS.memberNote);

  if (memberId && !isSafeId(memberId)) {
    return Response.json({ error: "Bad member" }, { status: 400, headers: noStore });
  }
  if (!memberId && !name) {
    return Response.json({ error: "Pick or type your name" }, { status: 400, headers: noStore });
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
      return Response.json({ error: "Could not save reply" }, { status: 404, headers: noStore });
    }
    return Response.json({ member }, { headers: noStore });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save reply";
    const http = message === "Crew list is full" ? 429 : 500;
    return Response.json({ error: message }, { status: http, headers: noStore });
  }
}
