import { getStore } from '@netlify/blobs';
import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const STORE_NAME = 'portfolio-cms';

function checkPassword(req) {
  const configured = Netlify.env.get('ADMIN_PASSWORD');
  if (!configured) {
    return { ok: false, status: 503, error: 'ADMIN_PASSWORD env var is not configured on Netlify.' };
  }

  const supplied = req.headers.get('x-admin-password') || '';
  const a = Buffer.from(configured);
  const b = Buffer.from(supplied);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, status: 401, error: 'Invalid admin password.' };
  }
  return { ok: true };
}

async function readFallbackData() {
  try {
    const raw = await readFile(join(process.cwd(), 'data.json'), 'utf8');
    return JSON.parse(raw);
  } catch {
    return { settings: {}, tracks: [], projects: [], inquiries: [] };
  }
}

export default async (req) => {
  const auth = checkPassword(req);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  const store = getStore(STORE_NAME);

  if (req.method === 'GET') {
    try {
      const savedData = await store.get('site-data', { type: 'json' });
      const savedInquiries = await store.get('inquiries', { type: 'json' });
      const fallback = savedData ? null : await readFallbackData();

      return Response.json({
        settings: (savedData || fallback)?.settings || {},
        tracks: Array.isArray((savedData || fallback)?.tracks) ? (savedData || fallback).tracks : [],
        projects: Array.isArray((savedData || fallback)?.projects) ? (savedData || fallback).projects : [],
        inquiries: Array.isArray(savedInquiries)
          ? savedInquiries
          : Array.isArray(fallback?.inquiries)
            ? fallback.inquiries
            : []
      });
    } catch (err) {
      return Response.json(
        { error: 'Failed to read admin data', details: err?.message },
        { status: 500 }
      );
    }
  }

  if (req.method === 'PUT') {
    let payload;
    try {
      payload = await req.json();
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    if (!payload || !Array.isArray(payload.projects)) {
      return Response.json({ error: 'Invalid payload: projects array required.' }, { status: 400 });
    }

    try {
      await store.setJSON('site-data', {
        settings: payload.settings || {},
        tracks: Array.isArray(payload.tracks) ? payload.tracks : [],
        projects: payload.projects
      });

      if (Array.isArray(payload.inquiries)) {
        await store.setJSON('inquiries', payload.inquiries);
      }

      return Response.json({ ok: true, savedAt: new Date().toISOString() });
    } catch (err) {
      return Response.json(
        { error: 'Failed to save admin data', details: err?.message },
        { status: 500 }
      );
    }
  }

  return Response.json({ error: 'Method not allowed' }, { status: 405 });
};

export const config = {
  path: '/api/admin'
};
