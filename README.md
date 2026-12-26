# Design system

Design tokens, a chart palette and chart helpers. Every chart example in this repo uses synthetic data.

```
packages/tokens       DTCG 2025.10 tokens, built by Style Dictionary into CSS, with contrast checks
packages/charts       Observable Plot presets and a donut, rendered at build time to SVG
packages/components   Astro components
docs                  The docs site, built with Starlight
```

## Use

```bash
pnpm install
pnpm build
pnpm check
```

`pnpm build` writes `packages/tokens/dist/tokens.css` and the docs site to `docs/dist`. It exits non-zero if any colour
pairing fails. `pnpm run docs` runs the docs site locally.

## Tokens

`packages/tokens/src/generate.mjs` computes every ramp in OKLCH and writes the DTCG files in `packages/tokens/tokens`.
`tokens.resolver.json` names the sets and the light and dark contexts. Style Dictionary reads them, and `check.mjs`
asserts the result.

CSS names: `--c-*` for colour, `--sp-*`, `--radius-*`, `--layout-*`, `--font-*`, and `--text-*`, `--leading-*`,
`--tracking-*` for type. Dark mode is `data-theme="dark"`, or the system setting when `data-theme` is absent.

## Chart colours

| Job | Tokens | Rule |
|---|---|---|
| Identity | `--c-chart-1` to `8` | Fixed order, never cycled. A ninth series folds into Other. |
| One thing matters | `--c-chart-1` and `--c-chart-neutral` | Highlight it, grey the rest. Use ranked bars. |
| How much | `--c-seq-1` to `7`, `--c-seq2-1` to `7` | One hue. Step 1 means little, in both themes. |
| Above or below | `--c-div-neg-*`, `--c-div-mid`, `--c-div-pos-*` | Two hues, near-grey midpoint. |
| Good or bad | `--c-status-*` | Reserved. Always with an icon and a label. |
| How dense, on a map | `--c-heat-1` to `6` | Cold to warm, the same in both themes. Reads by hue, so pair it with height or a legend. |

Text in a chart wears text tokens, never a series colour. Scatter plots, maps and small multiples stop at three series:
past that, some non-neighbouring pairs get too close for colour-blind readers. A label inside a fill takes white or the
dark ink, whichever passes 4.5:1, and should stay large or move outside the mark. Slot 1 is the brand orange each theme
uses, so the dark lightness ceiling sits at 0.76, not the usual 0.67.

Charts render at build time, so a page ships no chart JavaScript and its data stays in that page's HTML. Text inside an
SVG shrinks with it, so `renderResponsive` draws a chart for wide and narrow columns and CSS shows one. Plot's text uses a
system font, because Safari misplaces centred and right-aligned SVG text set in a web font. Test SVG text in Safari.
A chart drawn in the page can say what is under the pointer with `@n1kname/charts/pointer`: an HTML card in the
page's type, the other bars dimmed, gliding between steps, and the keyboard's arrow keys. `@n1kname/charts/spark` draws
a sparkline beside a figure as an SVG string, coloured by `--tone` from `spark.css`.

`scripts/check-public.mjs` fails on anything shaped like an email address, an IP address, coordinates or a home path.
Set `PRIVATE_TERMS_FILE` to also check a list kept outside the repo.

## Browser tests

`pnpm test:browser` opens every page of the built docs site in Chromium and WebKit, light and dark, at 1440 and 390
wide, and checks each for axe issues and sideways scroll. Run `pnpm build` first, and once per machine
`pnpm exec playwright install chromium webkit`. Every pull request runs it too. Publishing doesn't wait for it.

`browser-tests/known-issues.json` lists the problems that were already there, so a failure is a new one. After fixing
some, do a full run and `node browser-tests/accept.mjs browser-tests/results` to shorten the list. axe can't judge text
over a gradient, and only what a page shows when it loads is checked: no open menus, panels or hover.

## Release

Raise the version in a package's `package.json` and push to `main`. When the checks pass, `.github/workflows/publish.yml`
publishes every package whose version isn't on npm yet, with provenance. npm trusts that workflow (trusted publishing),
so there is no token. `node scripts/publish-new.mjs --dry-run` says what it would publish.

## Licence

MIT. See [LICENSE](LICENSE). Third-party notices are in [THIRD_PARTY.md](THIRD_PARTY.md).
