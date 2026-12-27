// A grid of cells, one per x and y, coloured by a value in steps: hours across, days or
// nights down. Returns Plot options without a style, so the same chart draws at build time
// (renderPlot) or in the browser (Plot.plot with the page's style).
//
// Cells are long: one object per cell, with its x, its y and its value. A cell with no value
// is left out (Plot draws nothing for it), so its place stays empty rather than looking like
// the lowest step. The rows
// set the height, so a chart with more rows is taller instead of more cramped.
//
// Turned on its side, days across and hours down, it keeps its height while days are added. For
// that, `columns` keeps only the newest that fit and `xEvery` labels them a week or two apart,
// counted back from the newest. The pointer follows by itself: it reads what was drawn.

import * as Plot from '@observablehq/plot';
import { sequential, tipStyle } from './theme.mjs';

// How tall a heatmap of this many rows is, for a page that holds the space before it draws.
export const heatmapHeight = (rows, rowHeight = 30) => rows * rowHeight + 44;

export const heatmap = (
  {
    cells,
    x,
    y,
    value,
    // Every x and y in order, including any with no cells.
    xDomain,
    yDomain,
    // How many of the newest x to draw, the last in xDomain: a number, or a function of the width.
    // About 10px a column is the least a pointer can pick. All of them by default.
    columns = Infinity,
    // Label every so many columns, counted back from the newest: 7 for weeks. Twice as far apart,
    // and twice again, until the labels have the room xLabelWidth asks.
    xEvery = null,
    xLabelWidth = 48,
    // Where each colour step starts: one fewer than the colours.
    steps,
    colors = sequential,
    rowHeight = 30,
    // The tooltip's text per cell.
    title,
    // Plot's own tooltip. Leave on for a chart drawn at build time; turn off when the page says
    // what is under the pointer itself, with `pointerCells` from ./pointer.mjs.
    pointer = true,
    // The labels on each axis. xTick gets (value, index, width).
    xTick = (v) => v,
    yTick = (v) => v,
    marginLeft = 56,
  },
  width,
) => {
  const most = Math.max(1, Math.floor(typeof columns === 'function' ? columns(width) : columns));
  // Plot leaves out a cell whose x isn't on the scale, so the older ones need no filter.
  const shown = most < xDomain.length ? xDomain.slice(-most) : xDomain;
  const column = (width - marginLeft) / shown.length;
  let apart = xEvery;
  while (apart && apart * column < xLabelWidth) apart *= 2;
  // The newest label sits where half of it still fits inside the chart.
  const last = shown.length - 1 - Math.max(0, Math.ceil(xLabelWidth / 2 / column - 0.5));
  const labelled = (i) => !apart || (i <= last && (last - i) % apart === 0);
  return {
    width,
    height: heatmapHeight(yDomain.length, rowHeight),
    marginLeft,
    marginRight: 0,
    marginTop: 8,
    marginBottom: 30,
    padding: 0.06,
    x: { domain: shown, label: null, tickSize: 0, tickFormat: (v, i) => (labelled(i) ? xTick(v, i, width) : '') },
    y: { domain: yDomain, label: null, tickSize: 0, tickFormat: yTick },
    color: { type: 'threshold', domain: steps, range: colors },
    marks: [Plot.cell(cells, { x, y, fill: value, ...(pointer ? { tip: tipStyle, title } : {}), className: 'enter-cell' })],
  };
};
