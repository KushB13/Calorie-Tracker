import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formatChannelFailure,
  isInvalidApiKeyDetail,
} from '@/services/aiService';
import { normalizeApiKey } from '../../api/ai';

const signedIn = vi.hoisted(() => ({ user: null as null | { getIdToken: (fresh?: boolean) => Promise<string> } }));
vi.mock('@/lib/signedInUser', () => ({ signedInUser: () => signedIn.user }));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Loads a fresh copy of aiService with someone signed in. */
async function loadSignedIn() {
  vi.resetModules();
  signedIn.user = { getIdToken: async (fresh) => (fresh ? 'fresh-token' : 'test-token') };
  return import('@/services/aiService');
}

function briefingParams(uid: string) {
  return { uid, dateKey: '2026-12-10', telemetrySummary: 'test', forceRefresh: true };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('normalizeApiKey', () => {
  it('trims whitespace and one pair of surrounding quotes', () => {
    expect(normalizeApiKey('  AQ.abc  ')).toBe('AQ.abc');
    expect(normalizeApiKey('"AQ.abc"')).toBe('AQ.abc');
    expect(normalizeApiKey("'AQ.abc'")).toBe('AQ.abc');
    expect(normalizeApiKey(' " AQ.abc " ')).toBe('AQ.abc');
  });

  it('leaves unmatched quotes and inner characters alone', () => {
    expect(normalizeApiKey('"AQ.abc')).toBe('"AQ.abc');
    expect(normalizeApiKey('AQ.a"b"c')).toBe('AQ.a"b"c');
  });

  it('returns undefined for empty values', () => {
    expect(normalizeApiKey(undefined)).toBeUndefined();
    expect(normalizeApiKey('')).toBeUndefined();
    expect(normalizeApiKey('   ')).toBeUndefined();
    expect(normalizeApiKey('""')).toBeUndefined();
  });
});

describe('Gemini key error messages', () => {
  it('recognises Google invalid-key responses', () => {
    expect(isInvalidApiKeyDetail('API key not valid. Please pass a valid API key.')).toBe(true);
    expect(isInvalidApiKeyDetail('API_KEY_INVALID')).toBe(true);
    expect(isInvalidApiKeyDetail('Quota exceeded')).toBe(false);
  });

  it('names the key, the variable and Google’s reason for an invalid key', () => {
    const msg = formatChannelFailure(
      'intelligence',
      400,
      'API key not valid. Please pass a valid API key.'
    );
    expect(msg).toContain('Intelligence AI key is not valid');
    expect(msg).toContain('API key not valid');
    expect(msg).toContain('GEMINI_INTELLIGENCE_API_KEY');
  });

  it('includes Google’s reason for a 403', () => {
    const msg = formatChannelFailure(
      'intelligence',
      403,
      'Requests from referer https://example.com/ are blocked.'
    );
    expect(msg).toContain('HTTP 403');
    expect(msg).toContain('Requests from referer');
    expect(msg).toContain('GEMINI_INTELLIGENCE_API_KEY');
  });
});

describe('Intelligence channel failure handling (mocked Gemini)', () => {
  it('stops after one request when Google says the key is invalid', async () => {
    const ai = await loadSignedIn();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      jsonResponse(400, {
        error: {
          code: 400,
          status: 'INVALID_ARGUMENT',
          message: 'API key not valid. Please pass a valid API key.',
        },
      })
    );

    const brief = await ai.generateDailyBriefing(briefingParams('u-invalid'));

    expect(brief.usedGemini).toBe(false);
    expect(brief.apiError).toContain('Intelligence AI key is not valid');
    expect(brief.apiError).toContain('API key not valid');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('reports the main endpoint’s 403 reason, not the backup endpoint’s', async () => {
    const ai = await loadSignedIn();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      expect(String(input)).toBe('/api/ai');
      if (JSON.parse(String(init?.body)).host === 'vertex') {
        return jsonResponse(403, {
          error: { code: 403, message: 'Agent Platform API has not been used in project 1 before or it is disabled.' },
        });
      }
      return jsonResponse(403, {
        error: { code: 403, message: 'Requests from referer https://example.com/ are blocked.' },
      });
    });

    const brief = await ai.generateDailyBriefing(briefingParams('u-referer'));

    expect(brief.apiError).toContain('HTTP 403');
    expect(brief.apiError).toContain('Requests from referer');
    expect(brief.apiError).not.toContain('Agent Platform API');
  });

  it('asks our own server, with the sign-in and the channel but no key', async () => {
    const ai = await loadSignedIn();
    expect(ai.isGeminiChannelConfigured('intelligence')).toBe(true);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      jsonResponse(200, {
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    headline: 'Steady week',
                    insight: 'Protein is on track.',
                    focusAction: 'Log your weigh-in.',
                  }),
                },
              ],
            },
          },
        ],
      })
    );

    const brief = await ai.generateDailyBriefing(briefingParams('u-quoted'));

    expect(brief.usedGemini).toBe(true);
    expect(brief.apiError).toBeUndefined();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('/api/ai');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer test-token');
    expect(JSON.parse(String(init?.body)).channel).toBe('intelligence');
    expect(JSON.stringify(init)).not.toMatch(/api[-_]?key/i);
  });

  it('stays offline without asking anyone when nobody is signed in', async () => {
    const ai = await loadSignedIn();
    signedIn.user = null;
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const brief = await ai.generateDailyBriefing(briefingParams('u-signed-out'));
    expect(brief.usedGemini).toBe(false);
    expect(brief.headline.length).toBeGreaterThan(3);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('asks once, then stays offline, when the server has no key or is not there', async () => {
    for (const answer of [
      () => jsonResponse(501, { error: { reason: 'no_key', message: 'AI is not set up.' } }),
      () => new Response('<!doctype html>', { status: 404 }),
    ]) {
      const ai = await loadSignedIn();
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer());
      const brief = await ai.generateDailyBriefing(briefingParams('u-no-key'));
      expect(brief.usedGemini).toBe(false);
      expect(brief.headline.length).toBeGreaterThan(3);
      expect(ai.isGeminiChannelConfigured('intelligence')).toBe(false);
      expect(ai.isGeminiChannelConfigured('chat')).toBe(true);
      await ai.generateDailyBriefing(briefingParams('u-no-key'));
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      fetchSpy.mockRestore();
    }
  });

  it('gets a fresh sign-in once when the server turns the old one down', async () => {
    const ai = await loadSignedIn();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => jsonResponse(401, { error: { reason: 'signed_out' } }));
    const brief = await ai.generateDailyBriefing(briefingParams('u-old-token'));
    expect(brief.usedGemini).toBe(false);
    const tokens = fetchSpy.mock.calls.map(([, init]) => (init?.headers as Record<string, string>).Authorization);
    expect(tokens).toEqual(['Bearer test-token', 'Bearer fresh-token']);
  });
});
