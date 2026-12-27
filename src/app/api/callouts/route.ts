import { clip, LIMITS } from "@/lib/limits";
import { createCallout, listCallouts } from "@/lib/store";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

export async function GET() {
  const callouts = await listCallouts();
  return Response.json({ callouts }, { headers: noStore });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Bad JSON" }, { status: 400, headers: noStore });
  }

  const jobName = clip(body.jobName, LIMITS.jobName);
  const callTime = clip(body.callTime, LIMITS.callTime);
  const location = clip(body.location, LIMITS.location);
  const notes = clip(body.notes, LIMITS.notes);
  const crewText = clip(body.crewText, LIMITS.crewPaste);

  if (!jobName || !callTime || !location) {
    return Response.json(
      { error: "Job name, date/time, and location are required" },
      { status: 400, headers: noStore },
    );
  }

  try {
    const callout = await createCallout({ jobName, callTime, location, notes, crewText });
    return Response.json({ callout }, { status: 201, headers: noStore });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create callout";
    const status = message === "Too many callouts" ? 429 : 500;
    return Response.json({ error: message }, { status, headers: noStore });
  }
}
