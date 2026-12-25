/**
 * The only place the Gemini keys are used. The browser sends its request here with the person's
 * Firebase sign-in, and this adds the key for that channel and passes Google's answer back.
 * See docs/ARCHITECTURE.md §5.
 */
type Channel = 'chat' | 'nutrition' | 'intelligence';

const KEY_NAMES: Record<Channel, string[]> = {
  chat: ['GEMINI_CHAT_API_KEY', 'GEMINI_COACH_API_KEY', 'GEMINI_API_KEY'],
  nutrition: ['GEMINI_NUTRITION_API_KEY', 'GEMINI_API_KEY'],
  intelligence: ['GEMINI_INTELLIGENCE_API_KEY', 'GEMINI_API_KEY'],
};

const MAX_BODY = 4_500_000;
const PASSED_ON = ['contents', 'systemInstruction', 'generationConfig'];
const SIGNING_KEYS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

/**
 * Trims whitespace and one pair of matching surrounding quotes, a common mistake when pasting a
 * key into a hosting dashboard (e.g. `"AQ.abc..."`). Returns undefined for empty values.
 */
export function normalizeApiKey(raw: string | undefined): string | undefined {
  if (typeof raw !== 'string') return undefined;
  let key = raw.trim();
  const quoted = /^(['"`])(.*)\1$/s.exec(key);
  if (quoted) key = quoted[2].trim();
  return key || undefined;
}

/** `reason` tells the app this came from us, not from Google. */
function refuse(status: number, reason: string, message: string): Response {
  return Response.json({ error: { reason, message } }, { status });
}

function keyFor(channel: Channel): string | undefined {
  for (const name of KEY_NAMES[channel]) {
    // The old VITE_ names still work, so AI keeps running until the new keys are in place
    const key = normalizeApiKey(process.env[name]) ?? normalizeApiKey(process.env[`VITE_${name}`]);
    if (key) return key;
  }
  return undefined;
}

interface SigningKey extends JsonWebKey {
  kid: string;
}

let signingKeys: { keys: SigningKey[]; until: number } = { keys: [], until: 0 };

async function signingKey(kid: string): Promise<SigningKey | undefined> {
  if (Date.now() >= signingKeys.until) {
    const res = await fetch(SIGNING_KEYS_URL, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error('signing keys unavailable');
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 300);
    const { keys } = (await res.json()) as { keys: SigningKey[] };
    signingKeys = { keys, until: Date.now() + maxAge * 1000 };
  }
  return signingKeys.keys.find((k) => k.kid === kid);
}

const decode = (part: string) => Buffer.from(part, 'base64url');

/** True for a live Firebase sign-in to this app's own project. */
async function isSignedIn(token: string): Promise<boolean> {
  const [head, body, signature] = token.split('.');
  if (!head || !body || !signature) return false;
  let header: { alg?: string; kid?: string };
  let claims: { aud?: string; iss?: string; sub?: string; exp?: number; iat?: number };
  try {
    header = JSON.parse(decode(head).toString());
    claims = JSON.parse(decode(body).toString());
  } catch {
    return false;
  }
  const project =
    process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'obsidian-e69d8';
  const now = Date.now() / 1000;
  if (
    header?.alg !== 'RS256' ||
    typeof header.kid !== 'string' ||
    claims?.aud !== project ||
    claims.iss !== `https://securetoken.google.com/${project}` ||
    !claims.sub ||
    !(Number(claims.exp) > now) ||
    !(Number(claims.iat) <= now + 60)
  ) {
    return false;
  }
  const jwk = await signingKey(header.kid);
  if (!jwk) return false;
  const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
  return crypto.subtle.verify(
    algorithm,
    key,
    decode(signature),
    new TextEncoder().encode(`${head}.${body}`)
  );
}

export async function handleAi(request: Request): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'bad_request', 'Use POST.');

  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
  try {
    if (!token || !(await isSignedIn(token))) {
      return refuse(401, 'signed_out', 'Sign in to use AI.');
    }
  } catch {
    return refuse(503, 'sign_in_check', 'Could not check the sign-in.');
  }

  let body: {
    channel?: Channel;
    host?: string;
    model?: string;
    payload?: Record<string, unknown>;
  } | null;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return refuse(413, 'bad_request', 'That request is too large.');
    body = JSON.parse(text);
  } catch {
    return refuse(400, 'bad_request', 'Unreadable request.');
  }

  const { channel, host, model, payload } = body ?? {};
  const allowedModel =
    typeof model === 'string' &&
    (/^gemini-[a-z0-9.-]*flash[a-z0-9.-]*$/.test(model) ||
      model === process.env.VITE_GEMINI_MODEL?.trim());
  if (!channel || !Object.hasOwn(KEY_NAMES, channel) || !allowedModel || !payload?.contents) {
    return refuse(400, 'bad_request', 'Unknown request.');
  }

  const key = keyFor(channel);
  if (!key) return refuse(501, 'no_key', 'AI is not set up.');

  const base =
    host === 'vertex'
      ? 'https://aiplatform.googleapis.com/v1/publishers/google/models'
      : 'https://generativelanguage.googleapis.com/v1beta/models';
  try {
    const answer = await fetch(`${base}/${encodeURIComponent(model!)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(
        Object.fromEntries(PASSED_ON.filter((k) => payload[k]).map((k) => [k, payload[k]]))
      ),
      signal: AbortSignal.timeout(60_000),
    });
    return new Response((await answer.text()).replaceAll(key, '[key]'), {
      status: answer.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch {
    return refuse(504, 'no_answer', 'Gemini did not answer in time.');
  }
}

export default { fetch: handleAi };
