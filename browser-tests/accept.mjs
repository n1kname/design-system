// Rewrites known-issues.json from the results of a full run, after a fix or on purpose:
//   node browser-tests/accept.mjs browser-tests/results
// Refuses results that don't cover both browsers, both themes and both widths, since the problems
// of a run that is missing would drop off the list.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import config from './playwright.config.mjs';
import { KNOWN_FILE } from './known.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('Give the folder that holds the found-*.json files.');

const files = readdirSync(dir).filter((f) => /^found-.*\.json$/.test(f));
const checked = {};
const known = {};
for (const file of files) {
  const run = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  for (const [project, pages] of Object.entries(run.checked)) checked[project] = Math.max(checked[project] ?? 0, pages);
  for (const [where, rules] of Object.entries(run.found)) {
    for (const [rule, runs] of Object.entries(rules)) {
      const count = Math.max(...Object.values(runs).map((targets) => targets.length));
      (known[where] ??= {})[rule] = Math.max(known[where]?.[rule] ?? 0, count);
    }
  }
}

const most = Math.max(0, ...Object.values(checked));
const short = config.projects.map((p) => p.name).filter((name) => !checked[name] || checked[name] < most);
if (short.length) {
  console.error(`Not a full run. Missing or incomplete: ${short.join(', ')}.`);
  process.exit(1);
}

const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const out = sorted(Object.fromEntries(Object.entries(known).map(([where, rules]) => [where, sorted(rules)])));
writeFileSync(KNOWN_FILE, `${JSON.stringify(out, null, 2)}\n`);
console.log(`${Object.keys(out).length} pages with known problems written.`);
