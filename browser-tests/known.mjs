// The problems that were there when a page was last accepted: { page: { rule: how many elements } }.
// A count, not a selector, so moving an example on a page doesn't read as a new problem.
import { readFileSync } from 'node:fs';

export const KNOWN_FILE = new URL('./known-issues.json', import.meta.url);

// Starlight's own search button is on every page, so it is listed once under this name.
export const THEME = 'docs theme';
// Left open at the end: axe writes the attribute with its empty value.
export const THEME_PART = 'button[data-open-modal';

export const readKnown = () => JSON.parse(readFileSync(KNOWN_FILE, 'utf8'));
