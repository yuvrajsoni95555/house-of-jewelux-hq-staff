import { handleUpload } from '@vercel/blob/client';
import { db } from '../../../lib/db.js';
import { allow, AccessError, deny } from '../../../lib/core.js';
import { requireStaff } from '../../../lib/session.js';
import { MAX_MB, ORIGINAL } from '../../../lib/photos.js';

/* Gives the browser a short-lived token for one file, so big photos go straight to private storage. */
export async function POST(request) {
  try {
    const actor = (await requireStaff()).id;
    await allow(db(), actor, 'media:write');
    return Response.json(await handleUpload({
      request, body: await request.json(), token: process.env.BLOB_READ_WRITE_TOKEN,
      onBeforeGenerateToken: async path => {
        if (!ORIGINAL.test(path)) deny('Invalid file name');
        return { allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp'], maximumSizeInBytes: MAX_MB * 1024 * 1024, addRandomSuffix: true, allowOverwrite: false };
      },
    }));
  } catch (error) {
    if (error instanceof AccessError) return Response.json({ error: error.message }, { status: 403 });
    throw error;
  }
}
