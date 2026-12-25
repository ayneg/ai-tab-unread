// Bundles the extension's scripts and the local PoC page script. No network.
//   node scripts/build.mjs         -> dist/      (release)
//   node scripts/build.mjs --dev   -> dist-dev/  (adds src/dev diagnostics)
// The commit is shown on chrome://extensions as part of the version. Set
// BUILD_SHA when building outside a git checkout.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const dev = process.argv.includes('--dev');
const outdir = dev ? 'dist-dev' : 'dist';

function commit() {
  if (process.env.BUILD_SHA) return process.env.BUILD_SHA;
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    return git('rev-parse', 'HEAD') + (git('status', '--porcelain') ? '-dirty' : '');
  } catch {
    return 'unknown';
  }
}
const label = `${dev ? 'dev ' : ''}${commit()}`;

const common = { bundle: true, format: 'iife', target: 'chrome120', legalComments: 'none', logLevel: 'info' };

rmSync(outdir, { recursive: true, force: true });
mkdirSync(outdir, { recursive: true });
await build({
  ...common,
  entryPoints: ['content', 'background', 'consent'].map((name) => `src/entrypoints/${name}.ts`),
  outdir,
  define: { __DEV__: String(dev), __BUILD__: JSON.stringify(label) },
  minifySyntax: true, // drops the dev-only branch from the release build
});
cpSync('public', outdir, { recursive: true });
const manifest = JSON.parse(readFileSync('public/manifest.json', 'utf8'));
if (dev) manifest.name += ' (dev)';
// A full SHA pushes the name off the card on chrome://extensions, so the release shows 12 characters.
manifest.version_name = `${manifest.version} (${dev ? label : label.replace(/^([0-9a-f]{12})[0-9a-f]{28}/, '$1')})`;
writeFileSync(`${outdir}/manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
if (dev) cpSync('scripts/discover-selectors.js', `${outdir}/discover-selectors.js`);
else await build({ ...common, entryPoints: ['poc/poc.ts'], outfile: 'poc/poc.js' });
