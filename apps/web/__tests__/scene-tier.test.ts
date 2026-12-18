import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { PRIMAVERA3D_TIER_BOOTSTRAP, PRIMAVERA3D_TIER_KEY } from '../lib/scene-tier';

const WEB = resolve(__dirname, '..');
const VENDOR = join(WEB, 'lib', 'vendor', 'scene-tier');

interface Source {
  readonly package: string;
  readonly version: string;
  readonly commit: string;
  readonly dirty: boolean;
  readonly files: Readonly<Record<string, string>>;
}

/** Run the inline script the way a browser would, against fake globals. */
function run(options: {
  search?: string;
  stored?: string | null;
  nav?: Record<string, unknown>;
  media?: Record<string, boolean>;
}): Map<string, string> {
  const html = new Map<string, string>();
  const nav = options.nav ?? {
    userAgent: 'Mozilla/5.0 (Macintosh) Chrome/131.0 Safari/537.36',
    hardwareConcurrency: 8,
  };
  const fakeWindow = {
    location: { search: options.search ?? '' },
    localStorage: {
      getItem: (key: string) => (key === PRIMAVERA3D_TIER_KEY ? (options.stored ?? null) : null),
    },
    navigator: nav,
    matchMedia: (query: string) => ({ matches: options.media?.[query] === true }),
  };
  new Function('window', 'document', 'navigator', 'Date', PRIMAVERA3D_TIER_BOOTSTRAP)(
    fakeWindow,
    { documentElement: { setAttribute: (key: string, value: string) => html.set(key, value) } },
    nav,
    Date
  );
  return html;
}

const SKIP_DIRS = new Set(['node_modules', '.next', '.turbo', '__tests__']);

function files(directory: string): string[] {
  return readdirSync(directory).flatMap(name => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return SKIP_DIRS.has(name) || path === VENDOR ? [] : files(path);
    }
    return [path];
  });
}

const read = (path: string) => readFileSync(join(WEB, path), 'utf8');
const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

describe('the MADFAM scene tier, vendored (owner, 2026-12-18: one device check reused across all pertinent scenes)', () => {
  it('is the foundry’s @madfam/scene-tier, every file unedited', () => {
    const source = JSON.parse(readFileSync(join(VENDOR, 'SOURCE.json'), 'utf8')) as Source;
    expect(source.package).toBe('@madfam/scene-tier');
    expect(source.dirty).toBe(false);
    expect(source.commit).toMatch(/^[0-9a-f]{40}$/);
    for (const [name, sha] of Object.entries(source.files)) {
      expect(
        createHash('sha256')
          .update(readFileSync(join(VENDOR, name)))
          .digest('hex'),
        name
      ).toBe(sha);
    }
    const shipped = readdirSync(VENDOR).filter(name => name !== 'SOURCE.json');
    expect(shipped.sort()).toEqual(Object.keys(source.files).sort());
  });

  it('decides before first paint from Primavera3D’s own key, and fails closed', () => {
    expect(run({}).get('data-tier')).toBe('full');
    expect(
      run({ nav: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)' } }).get('data-tier')
    ).toBe('lite');
    expect(run({ media: { '(prefers-reduced-motion: reduce)': true } }).get('data-tier')).toBe(
      'still'
    );
    expect(run({ nav: { userAgent: 'Mozilla/5.0 HeadlessChrome/131.0' } }).get('data-tier')).toBe(
      'still'
    );
    expect(run({ search: '?tier=still' }).get('data-tier-source')).toBe('override');
    const measured = JSON.stringify({ version: 1, tier: 'lite', at: Date.now(), probed: true });
    expect(run({ stored: measured }).get('data-tier')).toBe('lite');
    // Withheld deviceMemory (Firefox, Safari) is unknown, never "4 GB".
    expect(
      run({
        nav: { userAgent: 'Mozilla/5.0 (Macintosh) Firefox/133.0', hardwareConcurrency: 8 },
      }).get('data-tier')
    ).toBe('full');
    expect(PRIMAVERA3D_TIER_BOOTSTRAP).toContain(JSON.stringify(PRIMAVERA3D_TIER_KEY));
    expect(PRIMAVERA3D_TIER_BOOTSTRAP.length).toBeLessThan(5000);
  });

  it('ships the drawn page by default and the bootstrap in the root layout', () => {
    const layout = read('app/layout.tsx');
    expect(layout).toMatch(/<html[^>]*data-tier="still"/);
    expect(layout).toMatch(/<html[^>]*suppressHydrationWarning/);
    expect(layout).toContain('__html: PRIMAVERA3D_TIER_BOOTSTRAP');
  });

  it('is what the landing hero asks, and three.js loads only after it says yes', () => {
    const hero = withoutComments(read('components/Scene3DHero.tsx'));
    expect(hero).toContain('settleSceneTier()');
    expect(hero).toContain("demoteTier('still', 'lost')");
    expect(hero).toContain('watchPreferences()');
    expect(hero).toContain("import('./Scene3DHeroCanvas')");
    // Only a type comes from the 3D chunk statically; the chunk itself is an import().
    expect(hero).not.toMatch(/from '(three|@react-three\/[a-z]+)'/);
    expect(hero).not.toMatch(/^import (?!type )[^;]*'\.\/Scene3DHeroCanvas'/m);
    expect(read('components/Scene3DHeroCanvas.tsx')).toMatch(/dpr=\{lite \? 1 :/);
  });

  it('is the only device check any Primavera3D scene makes', () => {
    // A scene asks `lib/scene-tier.ts`; nobody else probes WebGL, reads the
    // pointer, deviceMemory or hardwareConcurrency to pick a quality, or gates
    // 3D on Save-Data by hand. Exemptions carry their reason, and one that no
    // longer matches is itself a failure. (`packages/viewer-3d` is a tool where
    // 3D is the task, outside this app; it is not gated by the tier.)
    const EXEMPT: Readonly<Record<string, string>> = {};
    const adHoc =
      /getContext\(\s*['"](?:webgl|experimental-webgl)|matchMedia\(\s*['"]\(pointer:\s*coarse\)|connection\??\.saveData|deviceMemory|hardwareConcurrency/;
    const matches = files(WEB)
      .filter(path => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(path))
      .filter(path => adHoc.test(withoutComments(readFileSync(path, 'utf8'))))
      .map(path => relative(WEB, path));
    expect(matches.filter(path => EXEMPT[path] === undefined)).toEqual([]);
    for (const path of Object.keys(EXEMPT))
      expect(matches, `stale exemption: ${path}`).toContain(path);
  });
});
