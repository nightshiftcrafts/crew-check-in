const noStore = { "cache-control": "no-store" };

export function jsonError(error: string, status: number): Response {
  return Response.json({ error }, { status, headers: noStore });
}

export function jsonOk(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: noStore });
}

export function publicFailure(
  error: unknown,
  fallback: string,
  known: Record<string, number> = {},
): Response {
  const message = error instanceof Error ? error.message : "";
  const status = known[message];
  if (status) return jsonError(message, status);
  return jsonError(fallback, 500);
}
