import { mkdirSync, writeFileSync } from 'node:fs';
import { defineConfig, normalizePath } from 'vite';
import https from '@vitejs/plugin-basic-ssl';
import { validLayout } from './api/_layout.js';

// Rapier's portable build carries its engine as text inside the script, a third
// bigger and slow to start. Ship it as the file it is: browsers compile that
// while it downloads.
function realWasm() {
  return {
    name: 'rapier-wasm-file',
    apply: 'build',
    transform(code, id) {
      if (!/rapier2d-compat\/dist\/rapier\.mjs$/.test(normalizePath(id))) return;
      const inline = /\w+\.toByteArray\("AGFzb[^"]+"\)\.buffer/;
      if (!inline.test(code)) this.error('Rapier changed how it carries its engine; update realWasm() in vite.config.js');
      const file = normalizePath(id).replace('rapier.mjs', 'rapier_wasm2d_bg.wasm');
      return { code: `import engine from ${JSON.stringify(`${file}?url`)};\n${code.replace(inline, () => 'fetch(engine)')}`, map: null };
    }
  };
}

// Saves what /?bake draws. Only ever runs on this machine, in development.
function saveBaked() {
  return {
    name: 'save-baked',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__bake', async (req, res) => {
        const name = new URL(req.url, 'http://local').searchParams.get('name');
        if (req.method !== 'POST' || !/^first\.json$|^(lite\/)?\w+(\.\d)?(\.glow)?$/.test(name)) return res.writeHead(400).end();
        const parts = [];
        for await (const part of req) parts.push(part);
        mkdirSync('src/baked/lite', { recursive: true });
        writeFileSync(`src/baked/${name.endsWith('.json') ? name : `${name}.webp`}`, Buffer.concat(parts));
        res.end();
      });
    }
  };
}

// Writes what the layout launcher (/?debug) has moved. Development only.
function saveLayout() {
  return {
    name: 'save-layout',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__layout', async (req, res) => {
        // A JSON content type cannot be sent by another site without permission
        if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') return res.writeHead(400).end();
        let body = '';
        for await (const part of req) body += part;
        try {
          const layout = JSON.parse(body);
          if (!validLayout(layout)) return res.writeHead(400).end();
          writeFileSync('src/layout.json', `${JSON.stringify(layout, null, 2)}\n`);
          res.end();
        } catch {
          res.writeHead(400).end();
        }
      });
    },
    // The page has already moved the part; reloading it would only interrupt
    handleHotUpdate: ({ file }) => (normalizePath(file).endsWith('/src/layout.json') ? [] : undefined)
  };
}

// Two round trips saved on a phone: the stylesheet travels inside the page, and
// the board's pictures, the project covers and the drawing workers are all sent
// for before the script that needs them arrives.
// Computers are left alone, because only the script can tell which set they want.
function headStart() {
  const LATER = /^(env|tiles|doorFace|wiredGlass|hemp|fur|brass|steel|blood|handRed|paperShade)/; // not needed to open
  return {
    name: 'head-start',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const files = Object.values(bundle);
        for (const css of files.filter((f) => f.fileName.endsWith('.css'))) {
          const link = new RegExp(`<link[^>]+${css.fileName.replaceAll('.', '\\.')}[^>]*>`);
          if (!link.test(html)) continue;
          html = html.replace(link, () => `<style>${css.source}</style>`);
        }
        const pictures = files.filter((f) => f.originalFileNames?.some((n) => {
          const name = normalizePath(n).match(/src\/baked\/lite\/(.+)\.webp$/)?.[1];
          return name && !LATER.test(name);
        })).map((f) => f.fileName.replace('build/', ''));
        if (!pictures.length) this.error('No baked pictures found to ask for early; see headStart() in vite.config.js');
        const worker = files.find((f) => /bake\.worker-.+\.js$/.test(f.fileName))?.fileName;
        if (!worker) this.error('No drawing worker found; see headStart() in vite.config.js');
        // Everybody opens on these two
        const opening = files.filter((f) => f.originalFileNames?.some((n) => /src\/baked\/(first|lite\/env)\.webp$/.test(normalizePath(n)))).map((f) => `/${f.fileName}`);
        if (opening.length !== 2) this.error('Thumbnails or reflections missing; open /?bake');
        // Every script the page opens with, however the bundler has split them
        const scripts = [...html.matchAll(/(?:src|href)="(\/build\/[^"]+\.js)"/g)].map((m) => m[1]);
        // First the script, then the pictures: on a phone line they would starve it
        const ask = `
    window.early = {};
    for (const f of ${JSON.stringify(opening)}) early[f] = fetch(f, { priority: 'high' }).catch(() => null);
    if (matchMedia('(pointer: coarse)').matches) {
      early.hands = !window.OffscreenCanvas ? [] : Array.from({ length: Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)) }, () => new Worker('/${worker}', { type: 'module' }));
      const scripts = new Set(${JSON.stringify(scripts)});
      new PerformanceObserver((list, seen) => {
        for (const e of list.getEntries()) scripts.delete(new URL(e.name).pathname);
        if (early.late || scripts.size) return;
        seen.disconnect();
        Promise.all(${JSON.stringify(opening)}.map((f) => early[f])).then(() => {
          if (early.late) return;
          for (const f of ${JSON.stringify(pictures)}) early['/build/' + f] = fetch('/build/' + f).catch(() => null);
          siteData.then?.((d) => d?.projects.forEach((p) => /^assets\\/covers\\/\\d+\\.(jpg|webp)$/.test(p.image) && fetch('/' + p.image.replace(/covers\\/(\\d+)\\.\\w+/, 'covers/lite/$1.webp')).catch(() => {})));
        });
      }).observe({ type: 'resource', buffered: true });
    }`;
        return html.replace(/(window\.siteData = .+?)<\/script>/, (_, first) => `${first}${ask}</script>`);
      }
    }
  };
}

// `npm run phone` serves the same live site to devices on this Wi-Fi. It has to
// be https: browsers keep motion sensors from plain http pages. It keeps its own
// cache so it can run beside `npm run dev`.
export default defineConfig(({ mode }) => ({
  plugins: [realWasm(), headStart(), ...(mode === 'phone' ? [] : [saveBaked(), saveLayout()]), ...(mode === 'phone' ? [https()] : [])],
  cacheDir: mode === 'phone' ? 'node_modules/.vite-phone' : 'node_modules/.vite',
  server: {
    open: false,
    watch: { ignored: ['**/_original/**', '**/src/baked/**'] },
    ...(mode === 'phone' && { host: true, port: 5174, strictPort: true })
  },
  // Hashed files get their own folder so they can be cached for good. What is in
  // public/assets keeps its name when it changes, so it cannot be.
  build: { target: 'es2022', assetsDir: 'build', chunkSizeWarningLimit: 1200 }
}));
