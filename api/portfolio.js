import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readBlobData } from './_blob.js';

const CACHE_TAG = 'site-data'; // cleared by api/admin.js on save

async function readFallbackData() {
  try {
    const raw = await readFile(join(process.cwd(), 'public', 'data.json'), 'utf8');
    return JSON.parse(raw);
  } catch {
    return { settings: {}, projects: [] };
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const saved = await readBlobData().catch((err) => {
      console.error('Store unreadable', err);
      return null;
    });
    const base = saved || (await readFallbackData());
    // Browsers always ask; Vercel's edge answers without waking this function.
    // Saving clears the edge copy; the hour is only for when that clearing fails.
    // The fallback is never kept, in case the store is only briefly out of reach.
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    if (saved) {
      res.setHeader('Vercel-CDN-Cache-Control', 'max-age=3600, stale-while-revalidate=604800');
      res.setHeader('Vercel-Cache-Tag', CACHE_TAG);
    } else {
      res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
    }
    return res.status(200).json({
      settings: base.settings || {},
      projects: Array.isArray(base.projects) ? base.projects : [],
      layout: base.layout || {}
    });
  } catch (err) {
    return res.status(500).json({
      error: 'Failed to load portfolio data',
      details: err?.message
    });
  }
}
