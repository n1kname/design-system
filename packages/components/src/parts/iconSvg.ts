/**
 * An icon's SVG, made ready to show in a specimen: sized by its container, hidden from a screen
 * reader (the label says what it is), and, for a line icon, drawn with one pen.
 *
 * One pen, as Lucide's stroke-width: the root's line width becomes `--lw`, and every element that
 * sets its own stroke-width (a pin drawn as a dot, a bolder part) keeps its difference from it. So
 * a thinner line makes the whole icon lighter, not just its outline. An icon without a root
 * stroke-width (a filled drawing) is left as it is.
 *
 * Takes a whole <svg> or only its inner markup, which is then read as a 24 × 24 line icon.
 */
export function iconSvg(svg: string): string {
  const m = svg.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/i);
  let attrs = m
    ? m[1]
    : ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  let inner = m ? m[2] : svg;

  const sw = /\sstroke-width="([\d.]+)"/.exec(attrs);
  if (sw) {
    const base = parseFloat(sw[1]);
    attrs = attrs.replace(sw[0], ` style="stroke-width: var(--lw, ${base}px)"`);
    inner = inner.replace(/\sstroke-width="([\d.]+)"/g, (_, n: string) => {
      const d = Math.round((parseFloat(n) - base) * 1000) / 1000;
      return ` style="stroke-width: calc(var(--lw, ${base}px) ${d < 0 ? '-' : '+'} ${Math.abs(d)}px)"`;
    });
  }

  // The container sizes the icon, so width and height go; without a viewBox they become one.
  if (!/\sviewBox="/.test(attrs)) {
    const w = /\swidth="([\d.]+)/.exec(attrs)?.[1] ?? '24';
    const h = /\sheight="([\d.]+)/.exec(attrs)?.[1] ?? w;
    attrs += ` viewBox="0 0 ${w} ${h}"`;
  }

  attrs = attrs
    .replace(/\s(width|height|class|role|aria-[a-z]+)="[^"]*"/g, '')
    .replace(/\sxmlns(:\w+)?="[^"]*"/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg"${attrs} aria-hidden="true" focusable="false">${inner}</svg>`;
}
