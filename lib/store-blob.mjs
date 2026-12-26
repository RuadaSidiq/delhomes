// Keeps the site's data in a private Vercel Blob store, shared by every deployment.
import { BlobNotFoundError, BlobPreconditionFailedError, del, get, put } from '@vercel/blob';
const base = { access: 'private', addRandomSuffix: false };
const file = key => `site/${key}.json`;
// The tag comes back marked weak (W/) when the reply is compressed, and is refused on writing in that form.
const body = async (path, cached) => {
  try { const r = await get(path, { access: 'private', useCache: !!cached }); return r?.stream ? { bytes: Buffer.from(await new Response(r.stream).arrayBuffer()), etag: r.blob.etag.replace(/^W\//, '') } : null; }
  catch (e) { if (e instanceof BlobNotFoundError) return null; throw e; }
};
const json = (key, value, o) => put(file(key), JSON.stringify(value), { ...base, contentType: 'application/json', cacheControlMaxAge: 300, ...o });
export const blobStore = {
  async get(key, cached) { const r = await body(file(key), cached); return r && { data: JSON.parse(r.bytes.toString()), etag: r.etag }; },
  set: (key, value) => json(key, value, { allowOverwrite: true }),
  // Writes only if nobody else has written since `etag` was read. No etag means the entry must not exist yet.
  async swap(key, value, etag) {
    try { await json(key, value, etag ? { ifMatch: etag } : { allowOverwrite: false }); return true; }
    catch (e) { if (e instanceof BlobPreconditionFailedError || /already exists/i.test(e.message)) return false; throw e; }
  },
  del: key => del(file(key)),
  getPhoto: async name => (await body('uploads/' + name, true))?.bytes,
  setPhoto: (name, bytes) => put('uploads/' + name, bytes, { ...base, contentType: 'image/jpeg' }),
  delPhoto: name => del('uploads/' + name),
};
