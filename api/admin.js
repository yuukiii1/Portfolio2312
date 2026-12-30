import { put } from '@vercel/blob';
import { dangerouslyDeleteByTag } from '@vercel/functions';
import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BLOB_PATH, readBlobData } from './_blob.js';
import { validLayout } from './_layout.js';

// shortcut: wrong guesses are counted per server instance; add a Vercel Firewall rate limit rule if guessing is seen
const fails = new Map();
const TRIES = 5;
const WAIT = 15 * 60 * 1000;

function checkPassword(req) {
  const configured = process.env.ADMIN_PASSWORD;
  if (!configured) {
    return {
      ok: false,
      status: 503,
      error: 'ADMIN_PASSWORD env var is not configured.'
    };
  }

  const who = String(req.headers['x-forwarded-for'] || 'local').split(',')[0];
  const past = fails.get(who);
  if (past && Date.now() > past.until) fails.delete(who);
  if (fails.get(who)?.n >= TRIES) return { ok: false, status: 429, error: 'Too many wrong passwords. Try again in 15 minutes.' };

  const supplied = String(req.headers['x-admin-password'] || '');
  const a = Buffer.from(configured);
  const b = Buffer.from(supplied);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    fails.set(who, { n: (fails.get(who)?.n || 0) + 1, until: Date.now() + WAIT });
    return { ok: false, status: 401, error: 'Invalid admin password.' };
  }
  fails.delete(who);
  return { ok: true };
}

async function readFallbackData() {
  try {
    const raw = await readFile(join(process.cwd(), 'public', 'data.json'), 'utf8');
    return JSON.parse(raw);
  } catch {
    return { settings: {}, projects: [] };
  }
}

// saving stuff, password please
export default async function handler(req, res) {
  const auth = checkPassword(req);
  if (!auth.ok) {
    return res.status(auth.status).json({ error: auth.error });
  }

  if (req.method === 'GET') {
    try {
      const data = (await readBlobData()) || (await readFallbackData());
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        settings: data.settings || {},
        projects: Array.isArray(data.projects) ? data.projects : [],
        layout: data.layout || {}
      });
    } catch (err) {
      return res.status(503).json({
        error: 'Could not read the live data. Nothing was loaded; try again later.',
        details: err?.message
      });
    }
  }

  if (req.method === 'PUT') {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return res.status(503).json({
        error: 'BLOB_READ_WRITE_TOKEN is not configured. Connect a Vercel Blob store first.'
      });
    }

    let payload = req.body;
    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload);
      } catch {
        return res.status(400).json({ error: 'Invalid JSON body' });
      }
    }

    if (!payload || !Array.isArray(payload.projects)) {
      return res.status(400).json({ error: 'Invalid payload: projects array required.' });
    }
    if (payload.layout !== undefined && !validLayout(payload.layout)) {
      return res.status(400).json({ error: 'Invalid layout.' });
    }

    try {
      const layout = payload.layout ?? (await readBlobData())?.layout ?? {};
      await put(
        BLOB_PATH,
        JSON.stringify({
          settings: payload.settings || {},
          projects: payload.projects,
          layout
        }),
        {
          access: 'private',
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: 'application/json'
        }
      );

      await dangerouslyDeleteByTag('site-data').catch((err) => console.warn('Cache not cleared', err));

      return res.status(200).json({ ok: true, savedAt: new Date().toISOString() });
    } catch (err) {
      return res.status(500).json({
        error: 'Failed to save admin data',
        details: err?.message || String(err)
      });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
