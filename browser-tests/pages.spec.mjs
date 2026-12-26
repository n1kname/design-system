import { existsSync, globSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readKnown, THEME, THEME_PART } from './known.mjs';

const DIST = fileURLToPath(new URL('../docs/dist', import.meta.url));
if (!existsSync(`${DIST}/index.html`)) throw new Error('docs/dist is missing. Run `pnpm build` first.');

const pages = globSync('**/*.html', { cwd: DIST })
  .map((f) => `/${f.replace(/index\.html$/, '')}`)
  .sort();
const known = readKnown();

// Starlight makes a code block that scrolls reachable by keyboard, but only about 300 ms after the
// page loads. Before that axe reports a problem no reader has. A block that never becomes reachable
// is still reported: this stops waiting and lets axe judge it.
const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll('.expressive-code pre')].every(
          (pre) => pre.scrollWidth <= pre.clientWidth || pre.hasAttribute('tabindex'),
        ),
      null,
      { timeout: 5000 },
    )
    .catch(() => {});
  // The Facts demo enables its button 900 ms after the page loads. If that happens while axe runs, axe
  // pairs the disabled button's half opacity with an enabled one and reports a contrast no reader sees.
  await page
    .waitForFunction(() => !document.querySelector('#fd-year:disabled'), null, { timeout: 5000 })
    .catch(() => {});
};

// What sticks out past the right edge, for the message. Empty when the page doesn't scroll sideways.
const sideways = (page) =>
  page.evaluate(() => {
    const root = document.documentElement;
    if (root.scrollWidth <= root.clientWidth) return [];
    const out = [...document.body.querySelectorAll('*')].filter(
      (el) => el.getBoundingClientRect().right > root.clientWidth + 0.5,
    );
    const name = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + [...el.classList].map((c) => `.${c}`).join('');
    return [`${root.scrollWidth - root.clientWidth}px too wide: ${out.slice(0, 5).map(name).join(', ') || 'no element found'}`];
  });

for (const path of pages) {
  test(path, async ({ page }, testInfo) => {
    await page.goto(path);
    await settle(page);

    const found = {};
    const add = (where, rule, what) => ((found[where] ??= {})[rule] ??= []).push(what);

    for (const what of await sideways(page)) add(path, 'sideways-scroll', what);
    const { violations } = await new AxeBuilder({ page }).analyze();
    for (const { id, nodes } of violations) {
      for (const node of nodes) {
        const target = node.target.join(' ');
        add(target.startsWith(THEME_PART) ? THEME : path, id, target);
      }
    }

    await testInfo.attach('found', { body: JSON.stringify(found), contentType: 'application/json' });

    const fresh = Object.entries(found).flatMap(([where, rules]) =>
      Object.entries(rules)
        .filter(([rule, targets]) => targets.length > (known[where]?.[rule] ?? 0))
        .map(([rule, targets]) => `${rule}: ${targets.length} found, ${known[where]?.[rule] ?? 0} known\n  ${targets.join('\n  ')}`),
    );
    expect(fresh, `New problems on ${path}`).toEqual([]);
  });
}
