import { mkdirSync, writeFileSync } from 'node:fs';
import { defineConfig, normalizePath } from 'vite';
import https from '@vitejs/plugin-basic-ssl';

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
        if (req.method !== 'POST' || !/^(lite\/)?\w+(\.\d)?(\.glow)?$/.test(name)) return res.writeHead(400).end();
        const parts = [];
        for await (const part of req) parts.push(part);
        mkdirSync('src/baked/lite', { recursive: true });
        writeFileSync(`src/baked/${name}.webp`, Buffer.concat(parts));
        res.end();
      });
    }
  };
}

// `npm run phone` serves the same live site to devices on this Wi-Fi. It has to
// be https: browsers keep motion sensors from plain http pages. It keeps its own
// cache so it can run beside `npm run dev`.
export default defineConfig(({ mode }) => ({
  plugins: [realWasm(), ...(mode === 'phone' ? [] : [saveBaked()]), ...(mode === 'phone' ? [https()] : [])],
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
