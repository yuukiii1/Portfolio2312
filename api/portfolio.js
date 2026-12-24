import { list } from '@vercel/blob';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const BLOB_PATH = 'site-data.json';
const CACHE_TAG = 'site-data'; // cleared by api/admin.js on save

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
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const saved = await readBlobData();
    const base = saved || (await readFallbackData());
    // Browsers always ask; Vercel's edge answers without waking this function.
    // A copy older than a minute is refreshed behind the visitor's back. The
    // fallback is never kept, in case the store is only briefly out of reach.
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    if (saved) {
      res.setHeader('Vercel-CDN-Cache-Control', 'max-age=60, stale-while-revalidate=604800');
      res.setHeader('Vercel-Cache-Tag', CACHE_TAG);
    } else {
      res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
    }
    return res.status(200).json({
      settings: base.settings || {},
      projects: Array.isArray(base.projects) ? base.projects : []
    });
  } catch (err) {
    return res.status(500).json({
      error: 'Failed to load portfolio data',
      details: err?.message
    });
  }
}
