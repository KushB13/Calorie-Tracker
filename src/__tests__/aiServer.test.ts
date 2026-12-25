import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { findKeys } from '../../scripts/keepKeysOut';

const KEYS = {
  GEMINI_CHAT_API_KEY: 'AQ.chat-key-0123456789',
  GEMINI_NUTRITION_API_KEY: 'AQ.nutrition-key-0123456789',
  GEMINI_INTELLIGENCE_API_KEY: 'AQ.intelligence-key-0123456789',
};
const PROJECT = 'obsidian-e69d8';
const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);

let pair: CryptoKeyPair;
let other: CryptoKeyPair;
let publicJwk: JsonWebKey;
beforeAll(async () => {
  const make = () =>
    crypto.subtle.generateKey(
      { ...RSA, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
      true,
      ['sign', 'verify']
    ) as Promise<CryptoKeyPair>;
  [pair, other] = await Promise.all([make(), make()]);
  publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
});

async function token(claims: object = {}, header: object = {}, signer = pair): Promise<string> {
  const text = `${b64({ alg: 'RS256', kid: 'k1', ...header })}.${b64({
    aud: PROJECT,
    iss: `https://securetoken.google.com/${PROJECT}`,
    sub: 'someone',
    iat: now() - 10,
    exp: now() + 3600,
    ...claims,
  })}`;
  const signature = await crypto.subtle.sign(RSA, signer.privateKey, new TextEncoder().encode(text));
  return `${text}.${Buffer.from(signature).toString('base64url')}`;
}

const good = {
  channel: 'chat',
  host: 'studio',
  model: 'gemini-3.5-flash-lite',
  payload: { contents: [{ role: 'user', parts: [{ text: 'Hi' }] }] },
};

describe('the AI server (#79)', () => {
  let google: ReturnType<typeof vi.fn>;
  let handleAi: typeof import('../../api/ai').handleAi;

  beforeEach(async () => {
    vi.resetModules();
    for (const name of ['GEMINI_API_KEY', 'GEMINI_COACH_API_KEY', ...Object.keys(KEYS), 'FIREBASE_PROJECT_ID']) {
      vi.stubEnv(name, (KEYS as Record<string, string>)[name] ?? '');
      vi.stubEnv(`VITE_${name}`, '');
    }
    google = vi.fn(async () => Response.json({ candidates: [] }));
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) =>
      input.includes('securetoken@system')
        ? Response.json({ keys: [{ ...publicJwk, kid: 'k1' }] }, { headers: { 'cache-control': 'max-age=600' } })
        : google(input, init)
    );
    ({ handleAi } = await import('../../api/ai'));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const ask = async (body: unknown = good, bearer?: string) =>
    handleAi(
      new Request('https://app.test/api/ai', {
        method: 'POST',
        headers: { authorization: `Bearer ${bearer ?? (await token())}` },
        body: JSON.stringify(body),
      })
    );
  const reason = async (res: Response) => (await res.json()).error.reason;
  const sent = (call = 0) => google.mock.calls[call] as [string, RequestInit];

  it('gives each channel its own key, in a header and never in the address', async () => {
    for (const [channel, key] of [
      ['chat', KEYS.GEMINI_CHAT_API_KEY],
      ['nutrition', KEYS.GEMINI_NUTRITION_API_KEY],
      ['intelligence', KEYS.GEMINI_INTELLIGENCE_API_KEY],
    ]) {
      google.mockClear();
      expect((await ask({ ...good, channel })).status).toBe(200);
      const [url, init] = sent();
      expect(url).toBe(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
      );
      expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(key);
    }
  });

  it('refuses anyone whose sign-in does not check out, without calling Google', async () => {
    const signed = await token();
    const bad = {
      missing: '',
      nonsense: 'a.b.c',
      expired: await token({ exp: now() - 1 }),
      'for another project': await token({ aud: 'someone-elses-app' }),
      'from another issuer': await token({ iss: 'https://securetoken.google.com/other' }),
      'without a person': await token({ sub: '' }),
      'signed by someone else': await token({}, {}, other),
      'with an unknown key': await token({}, { kid: 'k2' }),
      'with no signature': `${b64({ alg: 'none', kid: 'k1' })}.${signed.split('.')[1]}.`,
      'with changed contents': [signed.split('.')[0], b64({ sub: 'x' }), signed.split('.')[2]].join('.'),
    };
    for (const [what, bearer] of Object.entries(bad)) {
      const res = await ask(good, bearer);
      expect(res.status, what).toBe(401);
      expect(await reason(res), what).toBe('signed_out');
    }
    expect(google).not.toHaveBeenCalled();
  });

  it('passes on only what a question needs, to Gemini Flash models only', async () => {
    await ask({ ...good, payload: { ...good.payload, generationConfig: { a: 1 }, tools: [{}], cachedContent: 'x' } });
    expect(Object.keys(JSON.parse(String(sent()[1].body)))).toEqual(['contents', 'generationConfig']);
    google.mockClear();
    for (const body of [
      { ...good, model: 'gemini-3-pro' },
      { ...good, model: '../files/flash' },
      { ...good, channel: 'toString' },
      { ...good, payload: {} },
      null,
    ]) {
      expect((await ask(body)).status).toBe(400);
    }
    expect((await ask({ ...good, extra: 'x'.repeat(4_600_000) })).status).toBe(413);
    expect(google).not.toHaveBeenCalled();
  });

  it('says so when there is no key, and accepts a quoted one', async () => {
    vi.stubEnv('GEMINI_CHAT_API_KEY', '');
    const res = await ask();
    expect(res.status).toBe(501);
    expect(await reason(res)).toBe('no_key');
    vi.stubEnv('GEMINI_CHAT_API_KEY', '"AQ.quoted-key"');
    await ask();
    expect((sent()[1].headers as Record<string, string>)['x-goog-api-key']).toBe('AQ.quoted-key');
  });

  it('still accepts the old names, until they are deleted', async () => {
    vi.stubEnv('GEMINI_CHAT_API_KEY', '');
    const keyUsed = async () => {
      google.mockClear();
      await ask();
      return (sent()[1].headers as Record<string, string>)['x-goog-api-key'];
    };
    for (const name of ['VITE_GEMINI_API_KEY', 'VITE_GEMINI_COACH_API_KEY', 'VITE_GEMINI_CHAT_API_KEY']) {
      vi.stubEnv(name, `key-from-${name}`);
      expect(await keyUsed()).toBe(`key-from-${name}`);
    }
  });

  it("passes on Google's errors without ever repeating the key", async () => {
    google.mockImplementation(async () =>
      Response.json({ error: { message: `Bad key ${KEYS.GEMINI_CHAT_API_KEY}` } }, { status: 400 })
    );
    const res = await ask();
    expect(res.status).toBe(400);
    expect((await res.json()).error.message).toBe('Bad key [key]');
  });
});

describe('the build check for keys (#79)', () => {
  it('finds a key by its value or its shape, and never names it', () => {
    const env = { VITE_GEMINI_CHAT_API_KEY: '"some-secret-value"' };
    expect(findKeys('x="some-secret-value"', env)).toEqual(['VITE_GEMINI_CHAT_API_KEY']);
    const shaped = `AQ.${'a'.repeat(50)}`;
    expect(findKeys(`x="${shaped}"`, {})).toEqual(['a key starting with AQ.']);
    expect(findKeys(`x="AIza${'b'.repeat(35)}"`, {})).toEqual(['a key starting with AIz']);
    expect(findKeys('const FAQ="plain text"', env)).toEqual([]);
  });

  it("lets Firebase's public web key through", () => {
    const key = `AIza${'c'.repeat(35)}`;
    expect(findKeys(`x="${key}"`, { VITE_FIREBASE_API_KEY: key })).toEqual([]);
  });
});
