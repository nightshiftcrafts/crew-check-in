import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { jsonError } from "./http";

const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
const cache = globalThis as unknown as { localLeadToken?: Promise<string> };

function tokensMatch(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function leadTokenFromRequest(request: Request): string {
  const header = request.headers.get("x-lead-token")?.trim() ?? "";
  if (header) return header;
  const auth = request.headers.get("authorization")?.trim() ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return "";
}

async function localLeadToken(): Promise<string> {
  cache.localLeadToken ??= (async () => {
    await mkdir(".pglite", { recursive: true });
    try {
      const existing = (await readFile(".pglite/lead-token", "utf8")).trim();
      if (existing) return existing;
    } catch {
      // First local run creates a token file that stays gitignored with .pglite/.
    }
    const created = randomBytes(24).toString("base64url");
    await writeFile(".pglite/lead-token", created, { encoding: "utf8", mode: 0o600 });
    return created;
  })();
  return cache.localLeadToken;
}

export async function expectedLeadToken(): Promise<string | null> {
  const fromEnv = process.env.LEAD_TOKEN?.trim() ?? "";
  if (fromEnv) return fromEnv;
  if (published) return null;
  return localLeadToken();
}

export function normalizeLeadToken(raw: string): string {
  let value = raw.trim();
  if (!value) return "";
  try {
    value = decodeURIComponent(value).trim();
  } catch {
    // Keep the trimmed raw value when it is not valid URI encoding.
  }
  return value;
}

export async function leadTokenMatches(given: string): Promise<boolean> {
  const expected = await expectedLeadToken();
  const token = normalizeLeadToken(given);
  if (!expected || !token) return false;
  return tokensMatch(token, expected);
}

export async function requireLead(request: Request): Promise<Response | null> {
  const expected = await expectedLeadToken();
  if (!expected) return jsonError("Lead link is not set up", 503);
  const given = leadTokenFromRequest(request);
  if (!given || !tokensMatch(given, expected)) {
    return jsonError("Lead link required", 401);
  }
  return null;
}
