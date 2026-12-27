// Storage rules for the two API functions, against a fake store.
// node --experimental-test-module-mocks scripts/api-check.mjs
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

let get;
let stored;
mock.module(import.meta.resolve('@vercel/blob'), { namedExports: { get: (...a) => get(...a), put: async (_, body) => { stored = JSON.parse(body); } } });
process.env.BLOB_READ_WRITE_TOKEN = 'fake';
process.env.ADMIN_PASSWORD = 'pw';
const { default: portfolio } = await import('../api/portfolio.js');
const { default: admin } = await import('../api/admin.js');

async function call(handler, method = 'GET', body) {
  const out = { headers: {} };
  const res = {
    setHeader: (k, v) => { out.headers[k] = v; },
    status: (s) => { out.status = s; return res; },
    json: (b) => { out.body = b; return out; }
  };
  return handler({ method, body, headers: { 'x-admin-password': 'pw' } }, res);
}

test('saved data is served and held at the edge', async () => {
  get = async () => ({ stream: new Response('{"projects":[{"title":"LIVE"}]}').body });
  const r = await call(portfolio);
  assert.equal(r.body.projects[0].title, 'LIVE');
  assert.match(r.headers['Vercel-CDN-Cache-Control'], /max-age=3600/);
  assert.equal((await call(admin)).body.projects[0].title, 'LIVE');
});

test('nothing saved yet: both use the bundled data', async () => {
  get = async () => null;
  assert.ok((await call(portfolio)).body.projects.length);
  assert.ok((await call(admin)).body.projects.length);
});

test('store down: visitors get bundled data uncached, admin gets an error', async () => {
  get = async () => { throw new Error('blocked'); };
  const r = await call(portfolio);
  assert.equal(r.status, 200);
  assert.equal(r.headers['Vercel-CDN-Cache-Control'], 'no-store');
  assert.equal((await call(admin)).status, 503);
});

test('publishing without a layout keeps the saved one; a bad one is refused', async () => {
  get = async () => ({ stream: new Response('{"projects":[],"layout":{"file":{"x":1}}}').body });
  assert.equal((await call(admin, 'PUT', { projects: [] })).status, 200);
  assert.deepEqual(stored.layout, { file: { x: 1 } });
  assert.equal((await call(admin, 'PUT', { projects: [], layout: { file: { x: 'far' } } })).status, 400);
});
