import { isSafeId } from "@/lib/ids";
import { clip, isStatus, LIMITS } from "@/lib/limits";
import { addMember, getCallout, removeMember, setMemberStatus } from "@/lib/store";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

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
  const { id } = await context.params;
  if (!isSafeId(id)) {
    return Response.json({ error: "Not found" }, { status: 404, headers: noStore });
  }
  const callout = await getCallout(id);
  if (!callout) {
    return Response.json({ error: "Not found" }, { status: 404, headers: noStore });
  }
  const body = await readBody(request);
  if (!body) {
    return Response.json({ error: "Bad JSON" }, { status: 400, headers: noStore });
  }
  const name = clip(body.name, LIMITS.memberName);
  if (!name) {
    return Response.json({ error: "Name is required" }, { status: 400, headers: noStore });
  }
  try {
    const member = await addMember(id, name);
    return Response.json({ member }, { status: 201, headers: noStore });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not add person";
    const status = message === "Crew list is full" ? 429 : 500;
    return Response.json({ error: message }, { status, headers: noStore });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isSafeId(id)) {
    return Response.json({ error: "Not found" }, { status: 404, headers: noStore });
  }
  const body = await readBody(request);
  if (!body) {
    return Response.json({ error: "Bad JSON" }, { status: 400, headers: noStore });
  }
  const memberId = clip(body.memberId, 40);
  if (!isSafeId(memberId) || !isStatus(body.status)) {
    return Response.json({ error: "memberId and status are required" }, { status: 400, headers: noStore });
  }
  const note = body.note === undefined ? undefined : clip(body.note, LIMITS.memberNote);
  const member = await setMemberStatus({
    calloutId: id,
    memberId,
    status: body.status,
    note,
  });
  if (!member) {
    return Response.json({ error: "Not found" }, { status: 404, headers: noStore });
  }
  return Response.json({ member }, { headers: noStore });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isSafeId(id)) {
    return Response.json({ error: "Not found" }, { status: 404, headers: noStore });
  }
  const url = new URL(request.url);
  const memberId = clip(url.searchParams.get("memberId"), 40);
  if (!isSafeId(memberId)) {
    return Response.json({ error: "memberId is required" }, { status: 400, headers: noStore });
  }
  const removed = await removeMember(id, memberId);
  if (!removed) {
    return Response.json({ error: "Not found" }, { status: 404, headers: noStore });
  }
  return Response.json({ ok: true }, { headers: noStore });
}
