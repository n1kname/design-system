// Drives CardList: one long card per item, with a score dial, fact chips and actions. The same
// markup at build time (CardList's `items`) and at runtime (setCards), so both look the same.
//
//     import { setCards, setCardState, removeCard } from '@n1kname/components/cardlist.js';
//     setCards(list, rooms.map((r) => ({
//       id: r.id, title: r.name, subtitle: r.floor, score: r.score,
//       chips: [{ icon: 'map-pin', label: 'Next to the hall', tone: 'good' }],
//       actions: [{ action: 'like', icon: 'heart', label: 'Favourite', pressed: r.liked }, { action: 'remove', icon: 'x', label: 'Remove' }],
//     })));
//     list.addEventListener('card-open', (e) => open(e.detail.id));
//     list.addEventListener('card-action', (e) => act(e.detail.id, e.detail.action, e.detail.button));
//
// An item: { id, title, subtitle?, href?, lead?, trend?, score?, scoreText?, state?, reviewed?, unseen?,
// chips?: [{ icon?, label, tone? }], figures?: { [key]: { value, sub?, tone? } },
// actions?: [{ action, icon, label, pressed? }] }. Text is escaped; `lead` is HTML, put in as it
// is, in place of the dial. `href` makes the title a link, otherwise it's a button that fires
// `card-open`. The page sorts; the list keeps the order given.
//
// Figures: a list whose cards share a few numbers (now, target, lowest) gives CardList `columns`,
// [{ key, label, align? }], and each item its `figures` by key. They sit in columns between the
// title and the actions, lined up down the list, under a header row of the labels. Below 640px, and
// in a list too narrow for them, they wrap into a line under the chips, each with its label. setCards() reads the columns from the list;
// cardHTML() takes them as `columns`. A figure's tone 'good' tints it, as the good chip.
//
// Trend: a list with columns can give CardList `trend` ({ width?, label? }) and each item its
// `trend`, HTML put in as it is (a sparkline), in a column of that width just before the figures,
// lined up down the list; `label` heads it. Below 640px it takes the line under the chips, with the
// actions beside it.
// setCards() reads it from the list; cardHTML() takes it as `trend`. The page makes the trend's
// HTML say itself (an svg with role="img" and an aria-label, such as "Price over 90 days, falling").
//
// State follows one rule: hue says what kind of thing it is, weight says how much it needs you.
//   state: 'action'   your process, needing you soon: a band, a ring, and the page's filled chip
//   state: 'live'     your process, moving: a ring
//   state: 'good'     in the person's favour (a price at or under its target): a green ring and tint
//   unseen: true      new since the person last looked: a dot before the title
//   reviewed: true    they weighed in themselves: a spine
//   state: 'history'  closed or set aside: the words step down a level
// They stack: a live item someone reviewed shows the ring and the spine. Each state also says
// itself in words, in a chip the page writes (tone 'action', 'live', 'good' or 'history'), so colour never
// carries it alone. An action card pulses once on the first fill, so the eye finds it.
import { ICONS } from './icons';
import { snapshot, flip } from './flip.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const svg = (name, size = 14, stroke = 2) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ''}</svg>`;
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The dial's tone from the list's thresholds: good from `good`, warning from `warning`. */
export const scoreTone = (score, { good = 7, warning = 5 } = {}) => (score === null || score === undefined ? 'none' : score >= good ? 'good' : score >= warning ? 'warning' : 'neutral');

export const dialHTML = (score, opts = {}) => {
  if (score === null || score === undefined) return `<span class="score-dial none" role="img" aria-label="Not scored yet"><span>–</span></span>`;
  const max = opts.max ?? 10;
  const text = opts.text ?? (Number.isInteger(score) ? String(score) : score.toFixed(1));
  return `<span class="score-dial ${scoreTone(score, opts)}" style="--p:${Math.max(0, Math.min(1, score / max))}" role="img" aria-label="Score ${esc(text)} out of ${max}"><span>${esc(text)}</span></span>`;
};

const STATES = new Set(['action', 'live', 'good', 'history']);
const TONES = new Set(['good', 'action', 'live', 'history']);
const FIGURE_TONES = new Set(['good']);

const alignOf = (c) => (c.align === 'left' ? 'left' : 'right');

/** The figures of one card, a <dl> in the list's columns. A missing figure shows a dash. */
export const figuresHTML = (figures = {}, columns = []) =>
  `<dl class="card-figures">` +
  columns
    .map((c) => {
      const f = figures?.[c.key];
      const has = f && f.value !== null && f.value !== undefined && f.value !== '';
      const tone = has && FIGURE_TONES.has(f.tone) ? ` ${f.tone}` : '';
      const value = has ? `<span class="card-figure-value">${esc(f.value)}</span>` : `<span aria-hidden="true">–</span><span class="card-vh">None</span>`;
      return (
        `<div class="card-figure ${alignOf(c)}${tone}${has ? '' : ' none'}" data-col="${esc(c.key)}">` +
        `<dt class="card-figure-label">${esc(c.label)}</dt>` +
        `<dd>${value}</dd>` +
        (has && f.sub ? `<dd class="card-figure-sub">${esc(f.sub)}</dd>` : '') +
        `</div>`
      );
    })
    .join('') +
  `</dl>`;

/** The header row of the labels, for a list with columns. Hidden from screen readers: each figure says its own. */
export const columnsHeadHTML = (columns = [], trend) =>
  `<div class="card-cols-head" aria-hidden="true">` +
  (trend ? `<span class="card-figure-label card-trend-label">${esc(trend.label ?? '')}</span>` : '') +
  `<div class="card-figures">${columns.map((c) => `<span class="card-figure-label ${alignOf(c)}">${esc(c.label)}</span>`).join('')}</div></div>`;

export const cardHTML = (item, opts = {}) => {
  // "New: " is said with the title, since the dot before it is only drawn.
  const name = `${item.unseen ? '<span class="card-vh">New: </span>' : ''}${esc(item.title)}`;
  const title = item.href
    ? `<a class="card-open" href="${esc(item.href)}">${name}</a>`
    : `<button type="button" class="card-open">${name}</button>`;
  const chips = (item.chips ?? []).map((c) => `<li class="fact-chip${TONES.has(c.tone) ? ` ${c.tone}` : ''}">${c.icon ? svg(c.icon) : ''}<span>${esc(c.label)}</span></li>`).join('');
  const actions = (item.actions ?? [])
    .map((a) => `<button type="button" class="icon-button" data-action="${esc(a.action)}" aria-label="${esc(a.label)}" title="${esc(a.label)}"${a.pressed === undefined ? '' : ` aria-pressed="${a.pressed}"`}>${svg(a.icon, 18, 1.75)}</button>`)
    .join('');
  const marks =
    (STATES.has(item.state) ? ` data-state="${item.state}"` : '') +
    (item.reviewed ? ' data-reviewed' : '') +
    (item.unseen ? ' data-unseen' : '');
  return (
    `<li class="card-item" data-key="${esc(item.id)}"${marks}><article class="card">` +
    `<div class="card-lead">${item.lead ?? dialHTML(item.score, { ...opts, text: item.scoreText })}</div>` +
    `<div class="card-head"><h${opts.level ?? 3} class="card-title">${title}</h${opts.level ?? 3}>${item.subtitle ? `<p class="card-sub">${esc(item.subtitle)}</p>` : ''}</div>` +
    (chips ? `<ul class="card-chips">${chips}</ul>` : '') +
    (opts.columns?.length && opts.trend ? `<div class="card-trend">${item.trend ?? ''}</div>` : '') +
    (opts.columns?.length ? figuresHTML(item.figures, opts.columns) : '') +
    (actions ? `<div class="card-actions">${actions}</div>` : '') +
    `</article></li>`
  );
};

export const placeholdersHTML = (n, columns = 0, trend = false) => {
  const figures = columns ? `${trend ? '<div class="card-trend"><span class="bar trend"></span></div>' : ''}<div class="card-figures">${'<div class="card-figure right"><span class="bar"></span></div>'.repeat(columns)}</div>` : '';
  return Array.from({ length: n }, () => `<li class="card-item placeholder" aria-hidden="true"><div class="card"><div class="card-lead"><span class="score-dial none"></span></div><div class="card-head"><span class="bar wide"></span><span class="bar"></span></div><ul class="card-chips"><li class="bar chip"></li><li class="bar chip"></li></ul>${figures}</div></li>`).join('');
};

const columnsOf = (root) => {
  try {
    return root.dataset.columns ? JSON.parse(root.dataset.columns) : undefined;
  } catch {
    return undefined;
  }
};
const trendOf = (root) => root.dataset.trend !== undefined;
const opts = (root) => ({ good: Number(root.dataset.good ?? 7), warning: Number(root.dataset.warning ?? 5), max: Number(root.dataset.max ?? 10), level: Number(root.dataset.level ?? 3), columns: columnsOf(root), trend: trendOf(root) });

/** The trend column's width as CSS: a number is pixels; a length in px, rem, em or ch passes; else 132px. */
export const trendWidth = (w) => (typeof w === 'number' && w > 0 ? `${w}px` : typeof w === 'string' && /^\d+(\.\d+)?(px|rem|em|ch)$/.test(w.trim()) ? w.trim() : '132px');
const wrapOf = (root) => root.closest('.card-list-wrap');

/** 'loading' shows placeholder cards (after 300ms), 'empty' and 'failed' their slots, 'ready' the cards. */
export const setCardState = (root, state, { cards = 4 } = {}) => {
  if (state === 'loading') {
    root.innerHTML = placeholdersHTML(cards, columnsOf(root)?.length ?? 0, trendOf(root));
    root.setAttribute('aria-busy', 'true');
  } else root.removeAttribute('aria-busy');
  const wrap = wrapOf(root);
  if (wrap) wrap.dataset.state = state;
};

/** Fills the list. The first fill after loading rises in, staggered; later fills glide (flip). */
export const setCards = (root, items) => {
  const first = !root.dataset.filled;
  const before = first ? null : snapshot(root);
  root.innerHTML = items.map((i) => cardHTML(i, opts(root))).join('');
  root.removeAttribute('aria-busy');
  const wrap = wrapOf(root);
  if (wrap) wrap.dataset.state = items.length === 0 && wrap.querySelector('[data-state-for="empty"]') ? 'empty' : 'ready';
  if (first) {
    root.dataset.filled = '';
    if (!reduced()) {
      [...root.children].slice(0, 12).forEach((li, i) => { li.style.setProperty('--i', i); li.classList.add('enter'); });
      // Once per page: the action cards pulse as they arrive, so the eye finds what needs it.
      root.querySelectorAll('.card-item[data-state="action"]').forEach((li) => li.classList.add('pulse'));
    }
  } else flip(root, before);
};

/** Slides a card out, then closes the gap. Resolves when it's gone. */
export const removeCard = (root, id) =>
  new Promise((done) => {
    const li = [...root.children].find((x) => x.dataset.key === String(id));
    if (!li) return done();
    let gone = false;
    const go = () => {
      if (gone) return;
      gone = true;
      const before = snapshot(root);
      li.remove();
      flip(root, before);
      done();
    };
    if (reduced()) return go();
    li.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(24px)' }], { duration: 180, easing: 'ease-in' }).finished.then(go, go);
    // A hidden or background tab doesn't paint, so `finished` may never come: don't let a caller hang.
    setTimeout(go, 280);
  });

export const wireCards = (root) => {
  // A list filled at build time gets its one pulse when the page wires it.
  if (root.dataset.filled !== undefined && !reduced()) root.querySelectorAll('.card-item[data-state="action"]').forEach((li) => li.classList.add('pulse'));
  root.addEventListener('click', (e) => {
    const li = e.target.closest('.card-item');
    if (!li || li.classList.contains('placeholder')) return;
    const button = e.target.closest('[data-action]');
    if (button) {
      // The heart pops as it turns on; the page owns the state and sets aria-pressed.
      if (button.getAttribute('aria-pressed') === 'false' && !reduced()) button.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
      root.dispatchEvent(new CustomEvent('card-action', { detail: { id: li.dataset.key, action: button.dataset.action, button } }));
      return;
    }
    const open = e.target.closest('.card-open');
    if (open?.tagName === 'A') return;
    // A click anywhere on the card opens it, unless someone is selecting its text.
    if (!open && getSelection()?.toString()) return;
    root.dispatchEvent(new CustomEvent('card-open', { detail: { id: li.dataset.key } }));
  });
};
