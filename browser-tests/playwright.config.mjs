// Opens every page of the built docs site in Chromium and WebKit, light and dark, at two widths.
// Run `pnpm build` first: the tests read docs/dist, not the sources.
import { defineConfig } from '@playwright/test';

const PORT = 4399;
const themes = ['light', 'dark'];
const widths = [
  [1440, 900],
  [390, 844],
];
// A machine that already has a Chromium can point at it instead of downloading Playwright's own.
const executablePath = process.env.CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: '.',
  outputDir: './results/artifacts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['./report.mjs']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    // The finished state of a page is what gets judged, not a frame halfway through a fade.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: ['chromium', 'webkit'].flatMap((browserName) =>
    themes.flatMap((colorScheme) =>
      widths.map(([width, height]) => ({
        name: `${browserName} ${colorScheme} ${width}`,
        use: {
          browserName,
          colorScheme,
          viewport: { width, height },
          launchOptions: browserName === 'chromium' ? { executablePath } : {},
        },
      })),
    ),
  ),
  webServer: {
    command: `pnpm --filter @n1kname/docs run preview --port ${PORT}`,
    cwd: '..',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
});
