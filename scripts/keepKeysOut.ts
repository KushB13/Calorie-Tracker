import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Firebase's web key is meant to be public: it names the project and opens nothing by itself. */
function publicKeys(env: Record<string, string | undefined>): string[] {
  const source = readFileSync(new URL('../src/lib/firebase.ts', import.meta.url), 'utf8');
  return [env.VITE_FIREBASE_API_KEY?.trim() ?? '', ...(source.match(/AIza[\w-]{35}/g) ?? [])];
}

/** Says what kind of Gemini key is in `text`, never the key itself. */
export function findKeys(text: string, env: Record<string, string | undefined>): string[] {
  const found = new Set<string>();
  for (const [name, value] of Object.entries(env)) {
    const key = value?.trim().replace(/^(['"`])(.*)\1$/s, '$2').trim();
    if (/GEMINI.*KEY/.test(name) && key && key.length > 10 && text.includes(key)) found.add(name);
  }
  const allowed = publicKeys(env);
  for (const [key] of text.matchAll(/(?<![\w-])(?:AIza[\w-]{35}|AQ\.[\w-]{30,})/g)) {
    if (!allowed.includes(key)) found.add(`a key starting with ${key.slice(0, 3)}`);
  }
  return [...found];
}

/** Stops the build when a Gemini key would end up in the public site. */
export function keepKeysOut(env: Record<string, string | undefined>): Plugin {
  return {
    name: 'keep-keys-out',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        for (const file of Object.values(bundle)) {
          const text = file.type === 'chunk' ? file.code : Buffer.from(file.source).toString();
          const keys = findKeys(text, env);
          if (keys.length) {
            this.error(`${file.fileName} contains ${keys.join(', ')}. Keys belong in api/ai.ts.`);
          }
        }
      },
    },
  };
}
