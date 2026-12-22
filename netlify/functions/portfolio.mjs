import { getStore } from '@netlify/blobs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const STORE_NAME = 'portfolio-cms';

async function readFallbackData() {
  try {
    const raw = await readFile(join(process.cwd(), 'data.json'), 'utf8');
    return JSON.parse(raw);
  } catch {
    return { settings: {}, tracks: [], projects: [] };
  }
}

export default async (req) => {
  if (req.method !== 'GET') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const store = getStore(STORE_NAME);
    const saved = await store.get('site-data', { type: 'json' });
    const base = saved || (await readFallbackData());

    return Response.json(
      {
        settings: base.settings || {},
        tracks: Array.isArray(base.tracks) ? base.tracks : [],
        projects: Array.isArray(base.projects) ? base.projects : []
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=0, must-revalidate'
        }
      }
    );
  } catch (err) {
    return Response.json(
      { error: 'Failed to load portfolio data', details: err?.message },
      { status: 500 }
    );
  }
};

export const config = {
  path: '/api/portfolio'
};
