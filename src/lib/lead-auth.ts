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

function stripWrappingQuotes(value: string): string {
  if (value.length < 2) return value;
  const first = value[0];
  const last = value[value.length - 1];
  if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
    return value.slice(1, -1);
  }
  return value;
}

function decodeLeadToken(value: string): string {
  if (!value.includes("%")) return value;
  try {
    return decodeURIComponent(value);
  } catch {
    // Keep the trimmed raw value when it is not valid URI encoding.
    return value;
  }
}

export function normalizeLeadToken(raw: string): string {
  let value = raw.trim();
  if (!value) return "";
  value = stripWrappingQuotes(value).trim();
  value = decodeLeadToken(value).trim();
  value = stripWrappingQuotes(value).trim();
  return value;
}

export function canonicalLeadToken(raw: string): string {
  return normalizeLeadToken(raw).toLowerCase();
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
  const fromEnv = normalizeLeadToken(process.env.LEAD_TOKEN ?? "");
  if (fromEnv) return fromEnv;
  if (published) return null;
  return localLeadToken();
}

export async function leadTokenMatches(given: string): Promise<boolean> {
  const expected = await expectedLeadToken();
  const token = canonicalLeadToken(given);
  const canonicalExpected = expected ? canonicalLeadToken(expected) : "";
  if (!canonicalExpected || !token) return false;
  return tokensMatch(token, canonicalExpected);
}

export async function requireLead(request: Request): Promise<Response | null> {
  const expected = await expectedLeadToken();
  if (!expected) return jsonError("Lead link is not set up", 503);
  const given = leadTokenFromRequest(request);
  if (!given || !(await leadTokenMatches(given))) {
    return jsonError("Lead link required", 401);
  }
  return null;
}
