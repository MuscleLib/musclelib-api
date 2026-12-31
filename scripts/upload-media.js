// Asks the Worker of scripts/media-copy-worker.mjs to copy every photo and animation. Safe to repeat.
// Usage: WORKER_URL=https://... node scripts/upload-media.js
const { listAnimations, listImages } = require("../api/media");

const BATCH_SIZE = 40;
const ATTEMPTS = 3;

const sendBatch = async (files) => {
  const response = await fetch(process.env.WORKER_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(files),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Worker answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return response.json();
};

const run = async () => {
  if (!process.env.WORKER_URL) throw new Error("Set WORKER_URL.");
  const files = [
    ...listAnimations().map((name) => `animations/${name}`),
    ...listImages().map((name) => `exercises/${name}`),
  ];
  const total = { copied: 0, skipped: 0 };
  let pending = files;

  for (let attempt = 1; attempt <= ATTEMPTS && pending.length; attempt += 1) {
    const failed = [];
    for (let start = 0; start < pending.length; start += BATCH_SIZE) {
      const batch = pending.slice(start, start + BATCH_SIZE);
      try {
        const result = await sendBatch(batch);
        total.copied += result.copied;
        total.skipped += result.skipped;
        failed.push(...result.failed.map((failure) => failure.split(": ")[0]));
        if (result.failed.length) console.error(result.failed.slice(0, 5).join("\n"));
      } catch (error) {
        console.error(error.message);
        failed.push(...batch);
      }
    }
    pending = failed;
  }

  console.log(`${files.length} files: ${total.copied} copied, ${total.skipped} already there, ${pending.length} failed.`);
  if (pending.length) process.exitCode = 1;
};

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
