/* Private Vercel Blob store. Every upload gets a new random name, so nothing is ever overwritten. */
import { get, put } from '@vercel/blob';

export const canStore = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const token = () => process.env.BLOB_READ_WRITE_TOKEN;

export const save = async (path, bytes, contentType) => (await put(path, bytes, { access: 'private', addRandomSuffix: true, contentType, token: token() })).pathname;
export async function read(path) {
  const found = await get(path, { access: 'private', token: token() });
  if (!found) throw new Error(`Stored file is missing: ${path}`);
  return Buffer.from(await new Response(found.stream).arrayBuffer());
}
