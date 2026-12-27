// Where an amount comes from and where it goes: sources on the left, uses on the right, and a band
// between them as thick as the amount. Two columns, one colour per source, a name and a figure at
// every node. Returns an SVG string, as the sparkline does, so the same chart draws at build time
// and in the page.
//
// The scale is fixed by `size`, how tall all bands together are, and the height follows: every node
// gets the room its words need, so a small one keeps its label and labels never overlap. Under
// NARROW_AT the words move from beside the nodes to above them, and the bands take the full width.
//
// The geometry lives in sankeyPlan() alone. The pointer (`pointerSankey` in ./pointer.mjs) reads
// the same one, so what it points at is what is drawn.
//
//     import { sankey } from '@n1kname/charts/sankey';
//     import { drawn } from '@n1kname/charts/drawn';
//     import { pointerSankey } from '@n1kname/charts/pointer';
//
//     drawn(box, (width) => sankey(spec, width), { after: () => pointerSankey(box, spec) });

import { SYSTEM_SANS } from './theme.mjs';

const NARROW_AT = 480;
const NODE = 10; // a node's width
const LINE = 16; // a line of its words
const FONT = 13;
const EDGE = 4; // above and below everything

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v) => +v.toFixed(2);

// Words in the system sans, estimated, a little wide on purpose: there is nothing to measure with at
// build time.
const wide = (s) => String(s).length * FONT * 0.56;
const wrap = (label, room) => {
  const lines = [];
  for (const word of String(label).split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && wide(`${last} ${word}`) <= room) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
};

// Where a band's top edge is at x: the curve below, solved for x.
const curve = (band, x) => {
  let [lo, hi] = [0, 1];
  const mid = (band.x0 + band.x1) / 2;
  const at = (t, a, b, c, d) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
  for (let i = 0; i < 24; i++) {
    const t = (lo + hi) / 2;
    if (at(t, band.x0, mid, mid, band.x1) < x) lo = t;
    else hi = t;
  }
  return at(lo, band.y0, band.y0, band.y1, band.y1);
};

// sources: [{ key, label, color }]. uses: [{ key, label }]. flows: [{ from, to, value }], one per
// pair. Both columns keep the order given. A flow without a value above zero isn't drawn, and
// neither is a node without any. format: (value, node) → text; node is left out for a band.
export const sankeyPlan = ({ sources, uses, flows, format = String, size = 200, gap = 14 }, width) => {
  for (const f of flows) {
    if (!sources.some((s) => s.key === f.from)) throw new Error(`sankey: no source called ${f.from}`);
    if (!uses.some((u) => u.key === f.to)) throw new Error(`sankey: no use called ${f.to}`);
  }
  const real = flows.filter((f) => typeof f.value === 'number' && f.value > 0);
  const total = real.reduce((sum, f) => sum + f.value, 0);
  const narrow = width < NARROW_AT;
  const bands = sources.flatMap((s) =>
    uses.flatMap((u) =>
      real
        .filter((f) => f.from === s.key && f.to === u.key)
        // Never thinner than a line that can be seen.
        .map((f) => ({ from: s.key, to: u.key, value: f.value, color: s.color, h: Math.max((f.value / total) * size, 1) })),
    ),
  );

  const column = (nodes, side) => {
    const end = side === 'left' ? 'from' : 'to';
    const mine = nodes
      .map((node) => ({ ...node, side, bands: bands.filter((b) => b[end] === node.key) }))
      .filter((node) => node.bands.length);
    // Beside the nodes, no more than the words need; above them, half the chart, so the two columns'
    // words never meet.
    const room = narrow ? width / 2 - 8 : width * 0.26;
    let y = 0;
    for (const node of mine) {
      node.value = node.bands.reduce((sum, b) => sum + b.value, 0);
      node.figure = format(node.value, node);
      node.lines = wrap(node.label, room);
      node.h = node.bands.reduce((sum, b) => sum + b.h, 0);
      const words = (node.lines.length + 1) * LINE;
      const slot = narrow ? words + 4 + node.h : Math.max(words, node.h);
      node.slot = [y, y + slot];
      node.y = narrow ? y + words + 4 : y + (slot - node.h) / 2;
      node.text = narrow ? y : y + (slot - words) / 2;
      y += slot + gap;
    }
    const words = Math.max(0, ...mine.flatMap((node) => [...node.lines, node.figure].map(wide)));
    return { nodes: mine, height: Math.max(y - gap, 0), room: narrow ? 0 : words + 8 };
  };
  const left = column(sources, 'left');
  const right = column(uses, 'right');
  const height = Math.ceil(Math.max(left.height, right.height) + EDGE * 2);
  const x0 = left.room;
  const x1 = width - right.room - NODE;

  for (const col of [left, right]) {
    const down = (height - col.height) / 2;
    for (const node of col.nodes) {
      node.x = col === left ? x0 : x1;
      node.y += down;
      node.text += down;
      node.slot = node.slot.map((v) => v + down);
      let y = node.y;
      for (const b of node.bands) {
        b[col === left ? 'y0' : 'y1'] = y;
        y += b.h;
      }
    }
  }
  for (const b of bands) Object.assign(b, { x0: x0 + NODE, x1 });
  return { width, height, narrow, bands, nodes: [...left.nodes, ...right.nodes], nodeWidth: NODE };
};

// How tall the chart is at this width, for a page that holds the space before it draws.
export const sankeyHeight = (spec, width) => sankeyPlan(spec, width).height;

// The band's top and bottom edge at x.
export const bandAt = (band, x) => {
  const y = curve(band, Math.min(Math.max(x, band.x0), band.x1));
  return [y, y + band.h];
};

// What is at a point: a node in either column, or the band there, the thinnest where they cross
// and the nearest within a finger's slip. Null for open space.
export const sankeyHit = ({ nodes, bands, nodeWidth }, x, y) => {
  if (!bands.length) return null;
  const { x0, x1 } = bands[0];
  const side = x <= x0 + 2 ? 'left' : x >= x1 - 2 ? 'right' : null;
  const away = ([top, bottom]) => Math.max(top - y, y - bottom, 0);
  const nearest = (list, reach) => {
    const [first] = list.map((item) => ({ ...item, d: away(item.span) })).sort((a, b) => a.d - b.d || a.size - b.size);
    return first && first.d <= reach ? first : null;
  };
  if (side) {
    const hit = nearest(nodes.flatMap((node, i) => (node.side === side ? [{ kind: 'node', i, span: node.slot, size: node.h }] : [])), nodeWidth);
    return hit && { kind: hit.kind, i: hit.i };
  }
  const hit = nearest(bands.map((b, i) => ({ kind: 'band', i, span: bandAt(b, x), size: b.h })), 8);
  return hit && { kind: hit.kind, i: hit.i };
};

// The chart in words: each source with its figure and where it goes. For the box's label, or a
// line of text that only a screen reader reads. The page's table is still the record.
export const sankeyText = (spec) => {
  const { nodes, bands } = sankeyPlan(spec, 720);
  const { format = String } = spec;
  const name = (key) => nodes.find((node) => node.side === 'right' && node.key === key).label;
  return nodes
    .filter((node) => node.side === 'left')
    .map((node) => `${node.label}, ${node.figure}: ${bands.filter((b) => b.from === node.key).map((b) => `${format(b.value)} to ${name(b.to)}`).join(', ')}.`)
    .join(' ');
};

export const sankey = (spec, width) => {
  const { height, narrow, nodes, bands } = sankeyPlan(spec, width);
  if (!bands.length) return '';
  const path = (b) => {
    const m = n((b.x0 + b.x1) / 2);
    const [t0, t1, b0, b1] = [b.y0, b.y1, b.y0 + b.h, b.y1 + b.h].map(n);
    return `M${n(b.x0)} ${t0}C${m} ${t0} ${m} ${t1} ${n(b.x1)} ${t1}V${b1}C${m} ${b1} ${m} ${b0} ${n(b.x0)} ${b0}Z`;
  };
  // Thick ones first, so a thin one that crosses them stays in sight.
  const flows = bands
    .map((b, i) => [b, i])
    .sort(([a], [b]) => b.h - a.h)
    .map(([b, i]) => `<path class="sankey-band" data-band="${i}" d="${path(b)}" fill="${esc(b.color)}" fill-opacity="0.4"/>`);
  // A use is made of its sources, so its node shows them in their colours.
  const blocks = nodes.flatMap((node, i) =>
    node.bands.map((b) => `<rect class="sankey-node" data-node="${i}" data-band="${bands.indexOf(b)}" x="${n(node.x)}" y="${n(node.side === 'left' ? b.y0 : b.y1)}" width="${NODE}" height="${n(b.h)}" fill="${esc(b.color)}" shape-rendering="crispEdges"/>`),
  );
  const words = nodes.map((node) => {
    const left = node.side === 'left';
    const x = n(narrow ? (left ? 0 : width) : left ? node.x - 8 : node.x + NODE + 8);
    const line = (text, i, attrs) => `<tspan x="${x}" y="${n(node.text + LINE * i + 12)}" ${attrs}>${esc(text)}</tspan>`;
    return (
      `<text text-anchor="${left === narrow ? 'start' : 'end'}">` +
      node.lines.map((text, i) => line(text, i, 'fill="var(--c-text-secondary)"')).join('') +
      line(node.figure, node.lines.length, 'fill="var(--c-text)" font-weight="600"') +
      '</text>'
    );
  });
  // A halo in the surface colour, because above the nodes a band may pass behind the words.
  return (
    `<svg class="sankey" xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true" ` +
    `font-family="${esc(SYSTEM_SANS)}" font-size="${FONT}" style="display:block;max-width:100%;height:auto;overflow:visible;font-variant-numeric:tabular-nums">` +
    `<g class="enter-cell">${flows.join('')}${blocks.join('')}</g>` +
    `<g class="enter-fade" stroke="var(--c-surface)" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${words.join('')}</g></svg>`
  );
};
