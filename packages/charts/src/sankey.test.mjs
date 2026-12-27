// Synthetic data only, like everything in this repo.
import assert from 'node:assert/strict';
import { bandAt, sankey, sankeyHeight, sankeyHit, sankeyPlan, sankeyText } from './sankey.mjs';

const spec = {
  sources: [
    { key: 'a', label: 'Alder', color: 'var(--c-chart-1)' },
    { key: 'b', label: 'Birch from the far side of the hill', color: 'var(--c-chart-2)' },
    { key: 'none', label: 'Never used', color: 'var(--c-chart-3)' },
  ],
  uses: [{ key: 'x', label: 'Paper & card' }, { key: 'y', label: 'Tables' }, { key: 'z', label: 'Spoons' }],
  flows: [
    { from: 'b', to: 'y', value: 30 },
    { from: 'a', to: 'x', value: 50 },
    { from: 'a', to: 'y', value: 19.9 },
    { from: 'b', to: 'z', value: 0.1 },
    { from: 'b', to: 'x', value: 0 },
    { from: 'none', to: 'x', value: null },
  ],
  format: (v) => `${v} kg`,
};
const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} is not ${b}`);

for (const width of [320, 480, 720, 1000]) {
  const l = sankeyPlan(spec, width);
  const node = (key) => l.nodes.find((d) => d.key === key);
  assert.equal(l.bands.length, 4, 'no band for a zero or a missing figure');
  assert.ok(!node('none'), 'nor a node without any');
  close(node('a').value, 69.9, 'a node is the sum of its bands');
  // Thickness is the amount, on one scale for the whole chart.
  const band = (f, t) => l.bands.find((b) => b.from === f && b.to === t);
  close(band('a', 'x').h / band('b', 'y').h, 50 / 30, 'thickness follows the amount');
  assert.equal(band('b', 'z').h, 1, 'a tiny one can still be seen');
  // Both ends of every band lie inside its nodes, stacked without a gap or an overlap.
  for (const d of l.nodes) {
    const end = d.side === 'left' ? 'y0' : 'y1';
    let y = d.y;
    for (const b of d.bands) {
      close(b[end], y, `${d.key} at ${width}: bands stack`);
      y += b.h;
    }
    close(y, d.y + d.h, 'and fill the node');
    assert.ok(d.slot[0] >= 0 && d.slot[1] <= l.height, 'inside the chart');
    assert.ok(d.x >= 0 && d.x + l.nodeWidth <= width, 'and its width');
  }
  // Every node keeps the room its words need, so no two labels in a column overlap.
  for (const side of ['left', 'right']) {
    const column = l.nodes.filter((d) => d.side === side);
    column.slice(1).forEach((d, i) => assert.ok(d.slot[0] > column[i].slot[1], 'labels keep apart'));
    column.forEach((d) => assert.ok(d.slot[1] - d.slot[0] > (d.lines.length + 1) * 16 - 1e-6, 'and have room'));
  }
  assert.equal(sankeyHeight(spec, width), l.height, 'the height to hold is the height drawn');
  // What the pointer finds is what is drawn there.
  for (const [i, b] of l.bands.entries()) {
    close(bandAt(b, b.x0)[0], b.y0, 'a band starts at its source');
    close(bandAt(b, b.x1)[0], b.y1, 'and ends at its use');
    const [top, bottom] = bandAt(b, b.x0 + 6);
    assert.deepEqual(sankeyHit(l, b.x0 + 6, (top + bottom) / 2), { kind: 'band', i }, 'a point on a band finds it');
  }
  l.nodes.forEach((d, i) => assert.deepEqual(sankeyHit(l, d.x + 5, d.y + d.h / 2), { kind: 'node', i }, 'a point on a node finds it'));
  assert.equal(sankeyHit(l, width / 2, -40), null, 'open space finds nothing');
}

const svg = sankey(spec, 720);
assert.ok(!/#[0-9a-f]{6}/i.test(svg), 'no hex: colours are tokens');
assert.ok(svg.includes('Paper &amp; card'), 'names are escaped');
assert.ok(!/NaN|undefined/.test(svg), 'every number is one');
assert.equal((svg.match(/sankey-band/g) ?? []).length, 4, 'a path per band');
assert.ok(svg.indexOf('data-band="0"') < svg.indexOf('data-band="3"'), 'the thinnest is drawn over the rest');
assert.ok(sankeyPlan(spec, 320).narrow && !sankeyPlan(spec, 480).narrow, 'words above the nodes on a phone');

assert.equal(
  sankeyText(spec),
  'Alder, 69.9 kg: 50 kg to Paper & card, 19.9 kg to Tables. Birch from the far side of the hill, 30.1 kg: 30 kg to Tables, 0.1 kg to Spoons.',
  'the chart in words, in the order it is drawn',
);
assert.equal(sankey({ ...spec, flows: [] }, 720), '', 'nothing to draw is an empty string');
assert.throws(() => sankey({ ...spec, flows: [{ from: 'q', to: 'x', value: 1 }] }, 720), /no source called q/);

console.log('sankey: all assertions pass');
