// Compares every photo of the repository with the public address of the storage.
// Usage: MEDIA_URL=https://media.example.com node scripts/check-media.js
const fs = require("fs");
const path = require("path");
const { IMAGES_DIRECTORY, MEDIA_PREFIX, getMediaUrl } = require("../api/media");

const CONCURRENCY = 20;
const mediaUrl = getMediaUrl();

const listImages = () =>
  fs.readdirSync(IMAGES_DIRECTORY, { recursive: true })
    .filter((file) => file.endsWith(".jpg"))
    .map((file) => file.split(path.sep).join("/"));

const checkImage = async (image) => {
  const url = `${mediaUrl}/${MEDIA_PREFIX}/${image.split("/").map(encodeURIComponent).join("/")}`;
  const { headers, status } = await fetch(url, {
    method: "HEAD",
    // "null" is what browsers send after the redirect from the API.
    headers: { Origin: "null", "Accept-Encoding": "identity" },
    signal: AbortSignal.timeout(20_000),
  });
  if (status !== 200) return `status ${status}`;
  if (headers.get("content-type") !== "image/jpeg") return `type ${headers.get("content-type")}`;
  if (Number(headers.get("content-length")) !== fs.statSync(path.join(IMAGES_DIRECTORY, image)).size) return "different size";
  if (!headers.get("cache-control")?.includes("immutable")) return "no long cache";
  if (headers.get("access-control-allow-origin") !== "*") return "no CORS for every origin";
  return null;
};

const run = async () => {
  if (!mediaUrl) throw new Error("Set MEDIA_URL with the public address, starting with https://");
  const images = listImages();
  const problems = [];
  const queue = [...images];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    for (let image = queue.pop(); image; image = queue.pop()) {
      const problem = await checkImage(image).catch((error) => error.message);
      if (problem) problems.push(`${image}: ${problem}`);
    }
  }));
  console.log(`${images.length - problems.length} of ${images.length} photos are right.`);
  if (problems.length) throw new Error(`${problems.length} problems:\n${problems.slice(0, 20).join("\n")}`);
};

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
