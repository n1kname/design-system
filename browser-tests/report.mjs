// Writes everything the run found to results/found-*.json, and a summary to the log and to the
// GitHub check. The known problems are in there too: a passing run is not a run without problems.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { readKnown } from './known.mjs';

export default class Report {
  found = {};
  checked = {};

  onTestEnd(test, result) {
    const body = result.attachments.find((a) => a.name === 'found')?.body;
    if (!body) return;
    const project = test.parent.project().name;
    this.checked[project] = (this.checked[project] ?? 0) + 1;
    for (const [where, rules] of Object.entries(JSON.parse(body))) {
      for (const [rule, targets] of Object.entries(rules)) {
        const runs = ((this.found[where] ??= {})[rule] ??= {});
        if (targets.length > (runs[project]?.length ?? 0)) runs[project] = targets;
      }
    }
  }

  onEnd() {
    const ran = Object.values(this.checked).reduce((a, b) => a + b, 0);
    if (!ran) return;
    const dir = new URL('./results/', import.meta.url);
    mkdirSync(dir, { recursive: true });
    const name = process.env.RESULTS_NAME ?? 'local';
    writeFileSync(new URL(`found-${name}.json`, dir), `${JSON.stringify({ checked: this.checked, found: this.found }, null, 2)}\n`);

    const known = readKnown();
    const rows = Object.entries(this.found)
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([where, rules]) =>
        Object.entries(rules).map(([rule, runs]) => {
          const count = Math.max(...Object.values(runs).map((t) => t.length));
          const isNew = count > (known[where]?.[rule] ?? 0);
          return `| ${where} | ${rule} | ${count} | ${isNew ? 'new' : 'known'} | ${Object.keys(runs).join(', ')} |`;
        }),
      );
    const text = [
      `${ran} page checks, ${rows.length} kinds of problem (one per page and rule).`,
      '',
      '| Page | Rule | Elements | | Seen in |',
      '|---|---|---|---|---|',
      ...rows,
      '',
    ].join('\n');
    console.log(`\n${text}`);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  }
}
