import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(rootDir, 'dist');
fs.mkdirSync(distDir, { recursive: true });

// 1. Bundle zero-dependency passive hook observer (`hooks/observe.mjs`)
await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'hooks', 'observe.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  outfile: path.join(rootDir, 'hooks', 'observe.mjs'),
  logLevel: 'info',
});

// 2. Bundle standalone Stdio MCP server (`dist/server.mjs`)
await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'server', 'index.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  outfile: path.join(distDir, 'server.mjs'),
  logLevel: 'info',
});

// 3. Bundle browser UI (`src/ui/main.ts`) and inline into single self-contained `dist/app.html`
const uiBuild = await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'ui', 'main.ts')],
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  minify: true,
  write: false,
});

const jsCode = uiBuild.outputFiles[0].text;
const cssCode = fs.readFileSync(path.join(rootDir, 'src', 'ui', 'styles.css'), 'utf8');
const htmlTemplate = fs.readFileSync(path.join(rootDir, 'src', 'ui', 'index.html'), 'utf8');

// Safely splice CSS and JS without String.prototype.replace `$` pattern side-effects
const withCss = htmlTemplate.split('/*__INLINE_CSS__*/').join(cssCode);
const finalHtml = withCss.split('/*__INLINE_JS__*/').join(jsCode);

const appHtmlPath = path.join(distDir, 'app.html');
fs.writeFileSync(appHtmlPath, finalHtml, 'utf8');

const sizeKb = (Buffer.byteLength(finalHtml, 'utf8') / 1024).toFixed(1);
console.log(`Built self-contained MCP App HTML: dist/app.html (${sizeKb} KB)`);
