import { getStore } from '@netlify/blobs';

const STORE_NAME = 'portfolio-cms';

export default async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const name = String(body?.name || '').trim().slice(0, 120);
  const email = String(body?.email || '').trim().slice(0, 180);
  const message = String(body?.message || '').trim().slice(0, 3000);

  if (!name || !email || !message) {
    return Response.json({ error: 'Name, email, and message are required.' }, { status: 400 });
  }

  try {
    const store = getStore(STORE_NAME);
    const existing = (await store.get('inquiries', { type: 'json' })) || [];
    const entry = {
      id: Date.now(),
      name,
      email,
      message,
      status: 'NEW',
      notes: '',
      createdAt: new Date().toLocaleDateString('en-IN')
    };

    const next = Array.isArray(existing) ? [entry, ...existing] : [entry];
    await store.setJSON('inquiries', next);

    return Response.json({ ok: true, id: entry.id }, { status: 201 });
  } catch (err) {
    return Response.json(
      { error: 'Failed to save inquiry', details: err?.message },
      { status: 500 }
    );
  }
};

export const config = {
  path: '/api/inquiries'
};
