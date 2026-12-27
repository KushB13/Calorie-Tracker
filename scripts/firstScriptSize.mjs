// Warns when what has to download before anything shows grows past its limit (issue #60).
// Run after a build: npm run size
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = 200;
const dist = path.resolve(process.argv[2] ?? 'dist');
const html = readFileSync(path.join(dist, 'index.html'), 'utf8');

// The page names its own script, and any script that one can't start without
const files = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="\/([^"]+\.js)"/g)].map((m) => m[1]);
if (files.length === 0) throw new Error('No script found in dist/index.html');

let total = 0;
for (const file of files) {
  const kb = gzipSync(readFileSync(path.join(dist, file))).length / 1000;
  total += kb;
  console.log(`${kb.toFixed(0).padStart(5)} KB  ${file}`);
}
const summary = `First script: ${total.toFixed(0)} KB compressed (limit ${LIMIT_KB} KB)`;
console.log(summary);
if (total > LIMIT_KB) {
  console.log(`::warning title=The first script is too big::${summary}. Load the new part when it is opened: see onDemand in src/lib/onDemand.ts.`);
}
