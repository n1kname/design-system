// Synthetic data, generated from a fixed seed. Nothing here was ever measured.

const random = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

export const SERIES = ['Alder', 'Birch', 'Cedar'];
export const STACK = ['Alder', 'Birch', 'Cedar', 'Dogwood', 'Elm', 'Fir', 'Ginkgo', 'Hazel'];

export const lines = (() => {
  const r = random(7);
  return SERIES.flatMap((series, s) => {
    let y = 40 + s * 18;
    return Array.from({ length: 24 }, (_, week) => {
      y += (r() - 0.46) * 6;
      return { week: week + 1, series, y: Math.round(y * 10) / 10 };
    });
  });
})();

export const stack = (() => {
  const r = random(11);
  return ['Q1', 'Q2', 'Q3', 'Q4'].flatMap((period) =>
    STACK.map((series) => ({ period, series, value: Math.round(5 + r() * 20) })),
  );
})();

export const shares = [
  { label: 'Alder', value: 24 },
  { label: 'Birch', value: 21 },
  { label: 'Cedar', value: 16 },
  { label: 'Dogwood', value: 13 },
  { label: 'Elm', value: 10 },
  { label: 'Fir', value: 9 },
  { label: 'Ginkgo', value: 7 },
];

export const grid = (() => {
  const r = random(23);
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return days.flatMap((day, d) =>
    Array.from({ length: 24 }, (_, hour) => {
      const wave = Math.sin(((hour - 6) / 24) * Math.PI * 2);
      return { day, hour, value: Math.round(50 + 34 * wave + (d > 4 ? -8 : 6) + r() * 14) };
    }),
  );
})();

export const deltas = (() => {
  const r = random(31);
  return Array.from({ length: 12 }, (_, i) => ({ month: i + 1, delta: Math.round((r() - 0.5) * 36) }));
})();

// Twelve months of three series, for the pointer demo's stacked bars.
export const months = (() => {
  const r = random(43);
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return names.map((month) => ({ month, alder: Math.round(20 + r() * 14), birch: Math.round(8 + r() * 8), cedar: Math.round(4 + r() * 6) }));
})();

// Forty fictional outings, for the search demo: a route, its kind, a place and a year.
export const outings = (() => {
  const r = random(59);
  const routes = ['Alder loop', 'Birch ridge', 'Cedar trail', 'Dogwood lane', 'Elm circuit', 'Fir path', 'Ginkgo walk', 'Hazel climb'];
  const places = ['Northfield', 'Café Rivière', 'Old Harbour', 'Sint-Jacob', 'Lakeside', 'Mill Green'];
  const kinds = [['walk', 'Walk', 'var(--c-chart-5)'], ['ride', 'Ride', 'var(--c-chart-3)'], ['run', 'Run', 'var(--c-chart-6)'], ['swim', 'Swim', 'var(--c-chart-2)']];
  return Array.from({ length: 40 }, (_, i) => {
    const k = kinds[Math.floor(r() * (i % 7 === 0 ? 4 : 3))];
    return { id: `o${i}`, route: routes[Math.floor(r() * routes.length)], place: places[Math.floor(r() * places.length)], kind: k[0], kindLabel: k[1], color: k[2], year: String(2023 + Math.floor(r() * 3)), km: Math.round((2 + r() * 30) * 10) / 10 };
  });
})();

// Books added to a made-up library in a year: where they came from and which shelves they went to.
export const books = {
  sources: [
    { key: 'bought', label: 'Bought new', color: 'var(--c-chart-1)' },
    { key: 'given', label: 'Given by readers', color: 'var(--c-chart-2)' },
    { key: 'lent', label: 'On loan from other libraries', color: 'var(--c-chart-3)' },
  ],
  uses: [
    { key: 'novels', label: 'Novels' },
    { key: 'children', label: 'Children’s books' },
    { key: 'study', label: 'Study and reference' },
    { key: 'travel', label: 'Travel' },
    { key: 'music', label: 'Sheet music and songbooks' },
  ],
  flows: [
    { from: 'bought', to: 'novels', value: 420 },
    { from: 'bought', to: 'children', value: 310 },
    { from: 'bought', to: 'study', value: 150 },
    { from: 'bought', to: 'travel', value: 60 },
    { from: 'given', to: 'novels', value: 260 },
    { from: 'given', to: 'children', value: 90 },
    { from: 'given', to: 'travel', value: 45 },
    { from: 'given', to: 'music', value: 12 },
    { from: 'lent', to: 'study', value: 130 },
    { from: 'lent', to: 'music', value: 38 },
  ],
};

// Visitors in the same library's reading room, for every opening hour of 100 days. One afternoon
// wasn't counted.
export const OPEN_HOURS = Array.from({ length: 12 }, (_, i) => i + 9);
export const VISIT_STEPS = [5, 10, 20, 30, 45, 60];
export const visits = (() => {
  const r = random(41);
  return Array.from({ length: 100 }, (_, d) => {
    const date = new Date(Date.UTC(2026, 5, 1 + d));
    const weekend = date.getUTCDay() % 6 === 0;
    return OPEN_HOURS.map((hour) => {
      const busy = Math.exp(-((hour - (weekend ? 13 : 16)) ** 2) / 8) * (weekend ? 70 : 48);
      return { day: date.toISOString().slice(0, 10), hour, people: d === 88 && hour > 13 ? null : Math.round(busy * (0.6 + r() * 0.6) + r() * 4) };
    });
  }).flat();
})();

// How long its readers waited at the desk, in blocks of five minutes, against a promise of 15.
export const waits = [34, 61, 48, 22, 11, 5, 2].map((people, i) => ({ from: i * 5, wait: `${i * 5}–${i * 5 + 5}`, people }));
