import { get } from '@vercel/blob';

export const BLOB_PATH = 'site-data.json';

export async function readBlobData() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;
  const found = await get(BLOB_PATH, { access: 'private', useCache: false });
  return found ? new Response(found.stream).json() : null;
}
