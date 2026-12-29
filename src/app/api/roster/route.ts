import { jsonError, jsonOk, publicFailure } from "@/lib/http";
import { requireLead } from "@/lib/lead-auth";
import { clip, LIMITS } from "@/lib/limits";
import { listRoster, saveRosterPerson } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await requireLead(request);
  if (denied) return denied;
  try {
    const roster = await listRoster();
    return jsonOk({ roster });
  } catch {
    return jsonError("Could not load saved crew", 500);
  }
}

export async function POST(request: Request) {
  const denied = await requireLead(request);
  if (denied) return denied;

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
      name,
      role: clip(body.role, LIMITS.memberRole),
      phone: clip(body.phone, LIMITS.memberPhone),
    });
    return jsonOk({ person }, 201);
  } catch (error) {
    return publicFailure(error, "Could not save crew member", { "Saved crew is full": 429 });
  }
}
