const ALPHABET = "abcdefghijkmnopqrstuvwxyz23456789";

export function newId(length = 8): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export function isSafeId(value: string): boolean {
  return /^[a-z0-9-]{4,40}$/.test(value);
}

export function newToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export function isSafeToken(value: string): boolean {
  return /^[a-z0-9]{16,64}$/.test(value);
}
