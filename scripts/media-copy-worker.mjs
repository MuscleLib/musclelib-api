// Temporary Cloudflare Worker that copies photos from the public API to R2, without access keys:
// the bucket comes from the binding PHOTOS. It only writes known photo names that are not there yet.
// See "Photo Storage" in the README. Remove the Worker when the copy ends.
const SOURCE = "https://libapi.vercel.app/exercises";
const PREFIX = "exercises/v1";
const MAX_PER_CALL = 40; // The free plan allows 50 external requests per call.
const PHOTO = /^[\w.,'()&+-]+\/[01]\.jpg$/;

const copy = async (bucket, photo) => {
  const key = `${PREFIX}/${photo}`;
  if (await bucket.head(key)) return "skipped";

  const url = `${SOURCE}/${photo.split("/").map(encodeURIComponent).join("/")}`;
  // Manual, because the API may already be redirecting to this bucket.
  const response = await fetch(url, { redirect: "manual" });
  if (response.status !== 200 || response.headers.get("content-type") !== "image/jpeg") {
    throw new Error(`source answered ${response.status}`);
  }
  await bucket.put(key, await response.arrayBuffer(), {
    httpMetadata: { contentType: "image/jpeg", cacheControl: "public, max-age=31536000, immutable" },
  });
  return "copied";
};

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("Send a list of photos with POST.", { status: 405 });

    const photos = await request.json().catch(() => null);
    const isValid = Array.isArray(photos) && photos.length <= MAX_PER_CALL
      && photos.every((photo) => typeof photo === "string" && PHOTO.test(photo) && !photo.startsWith("."));
    if (!isValid) return Response.json({ message: `Send up to ${MAX_PER_CALL} photo names.` }, { status: 400 });

    const result = { copied: 0, skipped: 0, failed: [] };
    await Promise.all(photos.map(async (photo) => {
      try {
        result[await copy(env.PHOTOS, photo)] += 1;
      } catch (error) {
        result.failed.push(`${photo}: ${error.message}`);
      }
    }));
    return Response.json(result);
  },
};
