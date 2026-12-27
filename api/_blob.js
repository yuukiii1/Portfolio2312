import { get } from '@vercel/blob';

export const BLOB_PATH = 'site-data.json';

// null means nothing has been saved yet. A store that cannot be read throws, so
// old bundled data is never mistaken for what is live.
export async function readBlobData() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;
  // By name: list() has a small monthly allowance, and visitors would use it up
  const found = await get(BLOB_PATH, { access: 'private', useCache: false });
  return found ? new Response(found.stream).json() : null;
}
