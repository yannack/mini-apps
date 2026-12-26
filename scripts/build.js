/**
 * Mini-Apps Production Bundler (Zero Dependencies, Node 24 ESM)
 * - Copies root hub index.html and CNAME into dist/
 * - For each app under apps/<slug>/:
 *   - Inlines CSS & bundles ES modules in dependency order into dist/<slug>/index.html
 *   - Syntax-checks bundled JS via node --check
 *   - Copies manifest.webmanifest & icons/
 *   - Stamps deterministic content-hash CACHE_NAME into dist/<slug>/sw.js
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const APPS_DIR = path.join(ROOT, 'apps');
const DIST = path.join(ROOT, 'dist');

const APP_MODULE_ORDERS = {
  'jojo-multis': [
    'deck.js',
    'timer.js',
    'keypad.js',
    'mastery.js',
    'session.js',
    'storage.js',
    'feedback.js',
    'app.js'
  ],
  'jojo-dictee': [
    'words.js',
    'deck.js',
    'session.js',
    'storage.js',
    'speech.js',
    'feedback.js',
    'app.js'
  ]
};

function stripLocalEsmSyntax(source) {
  return source
    .replace(/^\s*import\s+[\s\S]*?from\s+['"]\.\/[^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+(async\s+function|function|class|const|let)\s+/gm, '$1 ');
}

function copyDirRecursive(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, entry.name);
    const d = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
}

function buildApp(slug) {
  const appSrc = path.join(APPS_DIR, slug, 'src');
  const appDist = path.join(DIST, slug);
  fs.mkdirSync(appDist, { recursive: true });

  let html = fs.readFileSync(path.join(appSrc, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(appSrc, 'css', 'styles.css'), 'utf8');

  const moduleOrder =
    APP_MODULE_ORDERS[slug] ||
    fs
      .readdirSync(path.join(appSrc, 'js'))
      .filter((f) => f.endsWith('.js'))
      .sort((a, b) => (a === 'app.js' ? 1 : b === 'app.js' ? -1 : a.localeCompare(b)));

  let combinedJs = '';
  for (const file of moduleOrder) {
    const raw = fs.readFileSync(path.join(appSrc, 'js', file), 'utf8');
    combinedJs += `\n/* === ${file} === */\n${stripLocalEsmSyntax(raw)}\n`;
  }

  // Syntax-check bundled JS before emitting HTML
  const tmpCheckFile = path.join(appDist, '.__bundle_check.mjs');
  fs.writeFileSync(tmpCheckFile, combinedJs, 'utf8');
  execFileSync(process.execPath, ['--check', tmpCheckFile], { stdio: 'inherit' });
  fs.unlinkSync(tmpCheckFile);

  const buildIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const buildLabel = `build ${buildIso.slice(0, 16).replace('T', ' ')} UTC`;

  html = html.replaceAll('__BUILD_TIMESTAMP__', buildIso);
  html = html.replaceAll('__BUILD_LABEL__', buildLabel);

  html = html.replace(
    '<link rel="stylesheet" href="css/styles.css">',
    () => `<style>\n${css}\n</style>`
  );
  html = html.replace(
    '<script type="module" src="js/app.js"></script>',
    () => `<script type="module">\n${combinedJs}\n</script>`
  );

  fs.writeFileSync(path.join(appDist, 'index.html'), html, 'utf8');

  const manifestPath = path.join(appSrc, 'manifest.webmanifest');
  if (fs.existsSync(manifestPath)) {
    fs.copyFileSync(manifestPath, path.join(appDist, 'manifest.webmanifest'));
  }

  copyDirRecursive(path.join(appSrc, 'icons'), path.join(appDist, 'icons'));

  const swPath = path.join(appSrc, 'sw.js');
  if (fs.existsSync(swPath)) {
    const hash = crypto
      .createHash('sha256')
      .update(html)
      .update(fs.existsSync(manifestPath) ? fs.readFileSync(manifestPath) : '')
      .digest('hex')
      .slice(0, 12);
    const cacheVersion = `${slug}-${hash}`;
    const swStamped = fs
      .readFileSync(swPath, 'utf8')
      .replace('__BUILD_CACHE_VERSION__', cacheVersion);
    fs.writeFileSync(path.join(appDist, 'sw.js'), swStamped, 'utf8');
    const kb = (fs.statSync(path.join(appDist, 'index.html')).size / 1024).toFixed(1);
    console.log(`Built dist/${slug}/index.html (${kb} KB) · SW cache ${cacheVersion}`);
  }
}

console.log('Building mini-apps into dist/...');
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

fs.copyFileSync(path.join(ROOT, 'src', 'index.html'), path.join(DIST, 'index.html'));
if (fs.existsSync(path.join(ROOT, 'CNAME'))) {
  fs.copyFileSync(path.join(ROOT, 'CNAME'), path.join(DIST, 'CNAME'));
}
// Prevent GitHub Pages Jekyll processing
fs.writeFileSync(path.join(DIST, '.nojekyll'), '', 'utf8');

for (const entry of fs.readdirSync(APPS_DIR, { withFileTypes: true })) {
  if (entry.isDirectory()) {
    buildApp(entry.name);
  }
}
