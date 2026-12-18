import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PRIMAVERA3D_TIER_BOOTSTRAP, PRIMAVERA3D_TIER_KEY } from '../lib/scene-tier';

const WEB = resolve(__dirname, '..');
const VENDOR = join(WEB, 'lib', 'vendor', 'scene-tier');
// The tool viewers' package carries its own copy (it cannot import the app).
const VIEWER = resolve(WEB, '..', '..', 'packages', 'viewer-3d', 'src');
const VIEWER_VENDOR = join(VIEWER, 'vendor', 'scene-tier');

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
      return SKIP_DIRS.has(name) || path === VENDOR || path === VIEWER_VENDOR ? [] : files(path);
    }
    return [path];
  });
}

const read = (path: string) => readFileSync(join(WEB, path), 'utf8');
const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

describe('the MADFAM scene tier, vendored (owner, 2026-12-18: one device check reused across all pertinent scenes)', () => {
  it('is the foundry’s @madfam/scene-tier, every file unedited, in the app and in viewer-3d', () => {
    const commits = new Set<string>();
    for (const dir of [VENDOR, VIEWER_VENDOR]) {
      const source = JSON.parse(readFileSync(join(dir, 'SOURCE.json'), 'utf8')) as Source;
      expect(source.package).toBe('@madfam/scene-tier');
      expect(source.dirty).toBe(false);
      expect(source.commit).toMatch(/^[0-9a-f]{40}$/);
      commits.add(source.commit);
      for (const [name, sha] of Object.entries(source.files)) {
        expect(
          createHash('sha256')
            .update(new Uint8Array(readFileSync(join(dir, name))))
            .digest('hex'),
          name
        ).toBe(sha);
      }
      const shipped = readdirSync(dir).filter(name => name !== 'SOURCE.json');
      expect(shipped.sort()).toEqual(Object.keys(source.files).sort());
    }
    expect(commits.size).toBe(1);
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

  it('is the only device check any Primavera3D scene or viewer makes', () => {
    // A presentation scene asks `lib/scene-tier.ts`; a viewer where 3D is the
    // task (`packages/viewer-3d`) asks `toolCapability.js`. Nobody else probes
    // WebGL, reads the pointer, deviceMemory or hardwareConcurrency to pick a
    // quality, or gates 3D on Save-Data by hand. Exemptions carry their reason,
    // and one that no longer matches is itself a failure.
    const EXEMPT: Readonly<Record<string, string>> = {};
    const adHoc =
      /getContext\(\s*['"](?:webgl|experimental-webgl)|matchMedia\(\s*['"]\(pointer:\s*coarse\)|connection\??\.saveData|deviceMemory|hardwareConcurrency/;
    const matches = [...files(WEB), ...files(VIEWER)]
      .filter(path => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(path))
      .filter(path => adHoc.test(withoutComments(readFileSync(path, 'utf8'))))
      .map(path => relative(WEB, path));
    expect(matches.filter(path => EXEMPT[path] === undefined)).toEqual([]);
    for (const path of Object.keys(EXEMPT))
      expect(matches, `stale exemption: ${path}`).toContain(path);
  });

  describe('the viewers where 3D is the task (packages/viewer-3d)', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    /** A fresh module per case: it keeps one WebGL2 probe per page load. */
    async function capability(context: ((kind: string, options?: unknown) => unknown) | null) {
      vi.resetModules();
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((
        kind: string,
        options?: unknown
      ) =>
        context ? context(kind, options) : null) as unknown as HTMLCanvasElement['getContext']);
      const mod = await import('../../../packages/viewer-3d/src/toolCapability.js');
      return { mod, result: mod.readToolCapability() };
    }

    const gpu = { getParameter: () => 'test GPU', getExtension: () => null };

    it('says plainly when the device cannot draw the 3D view', async () => {
      const none = await capability(null);
      expect(none.result).toMatchObject({ tier: 'still', reason: 'no-webgl2' });
      expect(none.mod.stillMessage(none.result.reason)).toMatch(/WebGL2 is not available/);
      // A context only without the performance caveat: a software renderer.
      const software = await capability((kind, options) =>
        kind === 'webgl2' &&
        (options as { failIfMajorPerformanceCaveat?: boolean }).failIfMajorPerformanceCaveat !==
          true
          ? gpu
          : null
      );
      expect(software.result).toMatchObject({ tier: 'still', reason: 'software-renderer' });
      expect(software.mod.stillMessage('software-renderer')).toMatch(/software renderer/);
    });

    it('draws on a GPU, and reduced motion never hides the viewport', async () => {
      const ok = await capability(kind => (kind === 'webgl2' ? gpu : null));
      expect(ok.result.tier).not.toBe('still');
      expect(ok.result.reason).toBeNull();
      vi.spyOn(window, 'matchMedia').mockImplementation(
        (query: string) =>
          ({ matches: query.includes('reduced-motion') }) as unknown as MediaQueryList
      );
      // Capability ignores preferences: reduced motion only stops the motion.
      expect(ok.mod.readToolCapability()).toMatchObject({ reducedMotion: true });
      expect(ok.mod.readToolCapability().tier).toBe(ok.result.tier);
    });

    it('is what ModelViewer and Scene3D use, in the sources and the shipped .js alike', () => {
      for (const name of ['ModelViewer.tsx', 'ModelViewer.js']) {
        const viewer = withoutComments(readFileSync(join(VIEWER, name), 'utf8'));
        expect(viewer, name).toContain('useToolCapability()');
        expect(viewer, name).toContain('stillMessage(capability.reason)');
        expect(viewer, name).toMatch(/capability\.tier === 'lite' \? 1 :/);
        expect(viewer, name).toMatch(/enableDamping[:=]\s*\{?!capability\.reducedMotion/);
        expect(viewer, name).toContain('fallback');
      }
      for (const name of ['Scene3D.tsx', 'Scene3D.js']) {
        const scene = withoutComments(readFileSync(join(VIEWER, name), 'utf8'));
        expect(scene, name).toContain('prefersReducedMotion');
        expect(scene, name).toMatch(/rotation && !reducedMotion/);
      }
    });
  });
});
