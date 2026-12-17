import { db } from '../../../lib/db.js';
import { requireStaff } from '../../../lib/session.js';
import { AccessError } from '../../../lib/access.js';
import { readPhoto } from '../../../lib/photos.js';
import { siteUrl } from '../../../lib/github.js';

export async function GET(request, { params }) {
  const original = new URL(request.url).searchParams.has('original');
  try {
    const photo = await readPhoto(db(), (await requireStaff()).id, (await params).id, original);
    if (photo.path) return Response.redirect(`${siteUrl()}/${photo.path}`, 302);
    // streamed, because hosting limits a whole response to 4.5 MB
    return new Response(new Blob([photo.bytes]).stream(), { headers: { 'Content-Type': photo.type, 'Cache-Control': 'private, max-age=3600', ...(original && { 'Content-Disposition': `attachment; filename="${photo.name}"` }) } });
  } catch (error) {
    if (error instanceof AccessError) return new Response(error.message, { status: 403 });
    throw error;
  }
}
