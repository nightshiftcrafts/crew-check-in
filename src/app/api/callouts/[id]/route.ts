import { jsonError, jsonOk } from "@/lib/http";
import { isSafeId } from "@/lib/ids";
import { getCallout } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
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
    return jsonOk({ callout });
  } catch {
    return jsonError("Could not load this callout", 500);
  }
}
