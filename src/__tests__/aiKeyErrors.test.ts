import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formatChannelFailure,
  isInvalidApiKeyDetail,
  normalizeApiKey,
} from '@/services/aiService';

const FAKE_KEY = 'AQ.test-intelligence-key-0123456789';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Loads a fresh copy of aiService with only the Intelligence key set to `rawKey`. */
async function loadWithIntelligenceKey(rawKey: string) {
  vi.resetModules();
  vi.stubEnv('VITE_GEMINI_API_KEY', '');
  vi.stubEnv('VITE_GEMINI_INTELLIGENCE_API_KEY', rawKey);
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
    expect(msg).toContain('VITE_GEMINI_INTELLIGENCE_API_KEY');
  });

  it('includes Google’s reason for a 403', () => {
    const msg = formatChannelFailure(
      'intelligence',
      403,
      'Requests from referer https://example.com/ are blocked.'
    );
    expect(msg).toContain('HTTP 403');
    expect(msg).toContain('Requests from referer');
    expect(msg).toContain('VITE_GEMINI_INTELLIGENCE_API_KEY');
  });
});

describe('Intelligence channel failure handling (mocked Gemini)', () => {
  it('stops after one request when Google says the key is invalid', async () => {
    const ai = await loadWithIntelligenceKey(FAKE_KEY);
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
    const ai = await loadWithIntelligenceKey(FAKE_KEY);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('aiplatform.googleapis.com')) {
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

  it('sends a quoted key without its quotes and succeeds', async () => {
    const ai = await loadWithIntelligenceKey(`"${FAKE_KEY}"`);
    expect(ai.isIntelligenceGeminiConfigured).toBe(true);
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
    const url = String(fetchSpy.mock.calls[0][0]);
    expect(url).toContain(`key=${encodeURIComponent(FAKE_KEY)}`);
    expect(url).not.toContain('%22');
  });
});
