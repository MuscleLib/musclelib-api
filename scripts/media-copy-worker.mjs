// Temporary Cloudflare Worker that copies photos and animations from this public repository to R2,
// without access keys: the bucket comes from the binding MEDIA and the branch from the text binding BRANCH.
// It only writes known file names that are not there yet.
// Called by scripts/upload-media.js. Remove the Worker when the copy ends.
const SOURCE = "https://raw.githubusercontent.com/MuscleLib/musclelib-api";
const MAX_PER_CALL = 40; // The free plan allows 50 external requests per call.
const KINDS = [
  { name: /^exercises\/([\w.,'()&+-]+\/[01]\.jpg)$/, prefix: "exercises/v1", type: "image/jpeg" },
  { name: /^animations\/([\w,'()&+-][\w.,'()&+-]*\.webp)$/, prefix: "animations/v1", type: "image/webp" },
];

const findKind = (file) => KINDS.find(({ name }) => name.test(file));

const copy = async (env, file) => {
  const { name, prefix, type } = findKind(file);
  const key = `${prefix}/${file.match(name)[1]}`;
  if (await env.MEDIA.head(key)) return "skipped";

  const response = await fetch(`${SOURCE}/${env.BRANCH}/${file.split("/").map(encodeURIComponent).join("/")}`);
  if (response.status !== 200 || response.headers.get("content-type") !== type) {
    throw new Error(`source answered ${response.status} ${response.headers.get("content-type")}`);
  }
  await env.MEDIA.put(key, await response.arrayBuffer(), {
    httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" },
  });
  return "copied";
};

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("Send a list of files with POST.", { status: 405 });

    const files = await request.json().catch(() => null);
    const isValid = Array.isArray(files) && files.length <= MAX_PER_CALL
      && files.every((file) => typeof file === "string" && !file.includes("..") && findKind(file));
    if (!isValid) return Response.json({ message: `Send up to ${MAX_PER_CALL} file names.` }, { status: 400 });

    const result = { copied: 0, skipped: 0, failed: [] };
    await Promise.all(files.map(async (file) => {
      try {
        result[await copy(env, file)] += 1;
      } catch (error) {
        result.failed.push(`${file}: ${error.message}`);
      }
    }));
    return Response.json(result);
  },
};
