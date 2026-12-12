const encoder = new TextEncoder();

const STATUS: Record<string, number> = {
  invalid_input: 400,
  invalid_score: 400,
  invalid_credentials: 401,
  invalid_token: 401,
  username_taken: 409,
  rate_limited: 429,
  not_found: 404,
  server_error: 500,
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export function fail(code: string): Response {
  return json({ error: code }, STATUS[code] ?? 400);
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match ? match[1].trim() : null;
}

export function withoutPin(save: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...save };
  delete copy.pin;
  return copy;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

const HMAC_CONTEXT = "spellbound-pin";

export async function hashPin(pepper: string, playerId: string, pin: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${HMAC_CONTEXT}:${playerId}:${pin}`)
  );
  return toBase64(new Uint8Array(signature));
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
