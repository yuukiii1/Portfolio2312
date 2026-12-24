import { list, put } from '@vercel/blob';
import { dangerouslyDeleteByTag } from '@vercel/functions';
import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const BLOB_PATH = 'site-data.json';

function checkPassword(req) {
  const configured = process.env.ADMIN_PASSWORD;
  if (!configured) {
    return {
      ok: false,
      status: 503,
      error: 'ADMIN_PASSWORD env var is not configured.'
    };
  }

  const supplied = String(req.headers['x-admin-password'] || '');
  const a = Buffer.from(configured);
  const b = Buffer.from(supplied);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, status: 401, error: 'Invalid admin password.' };
  }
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

async function readBlobData() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;
  try {
    const { blobs } = await list({ prefix: BLOB_PATH, limit: 1 });
    const match = blobs.find((b) => b.pathname === BLOB_PATH) || blobs[0];
    if (!match) return null;
    const res = await fetch(match.url, {
      headers: {
        Authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`
      },
      cache: 'no-store'
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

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
        projects: Array.isArray(data.projects) ? data.projects : []
      });
    } catch (err) {
      return res.status(500).json({
        error: 'Failed to read admin data',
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

    try {
      await put(
        BLOB_PATH,
        JSON.stringify({
          settings: payload.settings || {},
          projects: payload.projects
        }),
        {
          access: 'private',
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: 'application/json'
        }
      );

      // Drop the copies held at the edge so the next visitor gets this version.
      // If it fails they expire by themselves within a minute or so.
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
