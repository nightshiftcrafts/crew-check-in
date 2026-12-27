import { isSafeId } from "@/lib/ids";
import { getCallout } from "@/lib/store";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

export async function GET(
  _request: Request,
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
  return Response.json({ callout }, { headers: noStore });
}
