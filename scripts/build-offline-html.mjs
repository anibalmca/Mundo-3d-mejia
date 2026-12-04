import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { compile } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

async function buildOfflineHtml() {
  const indexCssPath = path.join(rootDir, 'src', 'index.css');
  const rawCss = fs.readFileSync(indexCssPath, 'utf8');

  // 1. Compile Tailwind v4 CSS across all TSX/TS/HTML sources
  const compiler = await compile(rawCss, {
    base: path.join(rootDir, 'src'),
    onDependency: () => {},
  });

  const scanner = new Scanner({
    sources: [
      { base: path.join(rootDir, 'src'), pattern: '**/*.{ts,tsx,js,jsx}', negated: false },
      { base: rootDir, pattern: 'index.html', negated: false },
    ],
  });

  const candidates = scanner.scan();
  const compiledCss = compiler.build(candidates);

  // Minify CSS using esbuild CSS transform
  const cssResult = await esbuild.transform(compiledCss, {
    loader: 'css',
    minify: true,
  });

  // 2. Bundle offlineEntry.tsx as classic IIFE (runs on file:// double-click with zero CORS/module issues)
  const jsResult = await esbuild.build({
    entryPoints: [path.join(rootDir, 'src', 'offlineEntry.tsx')],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: true,
    jsx: 'automatic',
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    alias: {
      '@': rootDir,
    },
  });

  const bundledJs = jsResult.outputFiles[0].text;

  // Escape closing script/style tags inside inlined payloads so HTML parser never breaks prematurely
  const safeCss = cssResult.code.replace(/<\/style>/gi, '<\\/style>');
  const safeJs = bundledJs.replace(/<\/script>/gi, '<\\/script>');

  const svgFaviconPath = path.join(rootDir, 'public', 'icon.svg');
  const svgDataUri = fs.existsSync(svgFaviconPath)
    ? `data:image/svg+xml;base64,${fs.readFileSync(svgFaviconPath).toString('base64')}`
    : '';

  const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>Presentación de planos eléctricos (Edición Offline)</title>
    <meta name="description" content="Aplicación autónoma 100% offline: simulador 3D, calculadora luminotécnica y planos eléctricos CNE / EM.010 del Perú." />
    ${svgDataUri ? `<link rel="icon" type="image/svg+xml" href="${svgDataUri}" />` : ''}
    <style>${safeCss}</style>
  </head>
  <body class="bg-slate-950 text-slate-100 antialiased selection:bg-amber-500/30 selection:text-amber-200">
    <div id="root"></div>
    <script>${safeJs}</script>
  </body>
</html>
`;

  const publicOut = path.join(rootDir, 'public', 'Presentacion_Planos_Electricos_Offline.html');
  fs.mkdirSync(path.dirname(publicOut), { recursive: true });
  fs.writeFileSync(publicOut, html, 'utf8');

  const distDir = path.join(rootDir, 'dist');
  if (fs.existsSync(distDir)) {
    fs.writeFileSync(path.join(distDir, 'Presentacion_Planos_Electricos_Offline.html'), html, 'utf8');
  }

  const sizeMb = (Buffer.byteLength(html, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(`[build-offline-html] Generated ${publicOut} (${sizeMb} MB)`);
}

buildOfflineHtml().catch((err) => {
  console.error('[build-offline-html] Failed:', err);
  process.exit(1);
});
