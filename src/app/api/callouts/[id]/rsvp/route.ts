import { jsonError, jsonOk, publicFailure } from "@/lib/http";
import { isSafeId, isSafeToken } from "@/lib/ids";
import { isLateEta } from "@/lib/board-format";
import { clip, isStatus, LIMITS } from "@/lib/limits";
import { getPublicCallout, rsvpWalkUp, rsvpWithToken } from "@/lib/store";
import type { PublicMember } from "@/lib/types";

export const dynamic = "force-dynamic";

function publicMember(member: {
  name: string;
  role: string;
  status: PublicMember["status"];
  note: string;
  eta: string;
  repliedAt: string | null;
}): PublicMember {
  return {
    name: member.name,
    role: member.role,
    status: member.status,
    note: member.note,
    eta: member.eta,
    repliedAt: member.repliedAt,
  };
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isSafeId(id)) {
    return jsonError("Not found", 404);
  }

  try {
    const callout = await getPublicCallout(id, "");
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
    return jsonError("Pick Confirm, Running Late, or Can't Make It", 400);
  }

  const token = clip(body.token, 64);
  const name = clip(body.name, LIMITS.memberName);
  const note = clip(body.note, LIMITS.memberNote);
  const etaRaw = clip(body.eta, LIMITS.memberEta);
  const eta = status === "late" && isLateEta(etaRaw) ? etaRaw : "";

  if (token) {
    if (!isSafeToken(token)) {
      return jsonError("This check-in link is not valid.", 404);
    }
    try {
      const member = await rsvpWithToken({
        calloutId: id,
        token,
        status,
        note,
        eta,
      });
      if (!member) {
        return jsonError("This check-in link is not valid.", 404);
      }
      return jsonOk({ member: publicMember(member) });
    } catch {
      return jsonError("Could not save reply", 500);
    }
  }

  if (!name) {
    return jsonError("Use your private check-in link, or type your name if you are not on the list.", 400);
  }

  try {
    const member = await rsvpWalkUp({
      calloutId: id,
      name,
      status,
      note,
      eta,
    });
    return jsonOk({ member: publicMember(member), token: member.token });
  } catch (error) {
    return publicFailure(error, "Could not save reply", {
      "Crew list is full": 429,
      "Use your private check-in link": 409,
    });
  }
}
