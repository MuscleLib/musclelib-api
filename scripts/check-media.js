// Compares every photo and animation of the repository with the public address of the storage.
// Usage: MEDIA_URL=https://media.example.com node scripts/check-media.js
const fs = require("fs");
const path = require("path");
const {
  ANIMATIONS_DIRECTORY, ANIMATIONS_PREFIX, IMAGES_DIRECTORY, MEDIA_PREFIX,
  getMediaUrl, listAnimations, listImages,
} = require("../api/media");

const CONCURRENCY = 20;
const mediaUrl = getMediaUrl();

const checkFile = async ({ directory, name, prefix, type }) => {
  const url = `${mediaUrl}/${prefix}/${name.split("/").map(encodeURIComponent).join("/")}`;
  const { headers, status } = await fetch(url, {
    method: "HEAD",
    // "null" is what browsers send after the redirect from the API.
    headers: { Origin: "null", "Accept-Encoding": "identity" },
    signal: AbortSignal.timeout(20_000),
  });
  if (status !== 200) return `status ${status}`;
  if (headers.get("content-type") !== type) return `type ${headers.get("content-type")}`;
  if (Number(headers.get("content-length")) !== fs.statSync(path.join(directory, name)).size) return "different size";
  if (!headers.get("cache-control")?.includes("immutable")) return "no long cache";
  if (headers.get("access-control-allow-origin") !== "*") return "no CORS for every origin";
  return null;
};

const run = async () => {
  if (!mediaUrl) throw new Error("Set MEDIA_URL with the public address, starting with https://");
  const files = [
    ...listImages().map((name) => ({ name, directory: IMAGES_DIRECTORY, prefix: MEDIA_PREFIX, type: "image/jpeg" })),
    ...listAnimations().map((name) => ({ name, directory: ANIMATIONS_DIRECTORY, prefix: ANIMATIONS_PREFIX, type: "image/webp" })),
  ];
  const problems = [];
  const queue = [...files];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    for (let file = queue.pop(); file; file = queue.pop()) {
      const problem = await checkFile(file).catch((error) => error.message);
      if (problem) problems.push(`${file.name}: ${problem}`);
    }
  }));
  console.log(`${files.length - problems.length} of ${files.length} files are right.`);
  if (problems.length) throw new Error(`${problems.length} problems:\n${problems.slice(0, 20).join("\n")}`);
};

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
