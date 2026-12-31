const fs = require("fs");
const path = require("path");

const IMAGES_DIRECTORY = path.join(__dirname, "../exercises");
const ANIMATIONS_DIRECTORY = path.join(__dirname, "../animations");

// Files under this prefix never change: a new version of the files uses the next number.
const MEDIA_PREFIX = "exercises/v1";
const ANIMATIONS_PREFIX = "animations/v1";
// Short, because removing MEDIA_URL has to bring the local files back.
const REDIRECT_CACHE_CONTROL = "public, max-age=3600, s-maxage=3600";

const getMediaUrl = () => {
  const mediaUrl = process.env.MEDIA_URL?.trim().replace(/\/+$/, "") || "";
  return /^https?:\/\//i.test(mediaUrl) ? mediaUrl : null;
};

// Digits only, so the address can never leave the folder of the exercise.
const findImage = (exerciseId, imageIndex) => {
  if (!/^\d+$/.test(imageIndex) || path.basename(exerciseId) !== exerciseId) return null;
  const file = path.join(IMAGES_DIRECTORY, exerciseId, `${imageIndex}.jpg`);
  return fs.existsSync(file) ? file : null;
};

const findAnimation = (exerciseId) => {
  if (path.basename(exerciseId) !== exerciseId) return null;
  const file = path.join(ANIMATIONS_DIRECTORY, `${exerciseId}.webp`);
  return fs.existsSync(file) ? file : null;
};

const listAnimations = () =>
  fs.readdirSync(ANIMATIONS_DIRECTORY).filter((file) => file.endsWith(".webp"));

const listImages = () =>
  fs.readdirSync(IMAGES_DIRECTORY, { recursive: true })
    .filter((file) => file.endsWith(".jpg"))
    .map((file) => file.split(path.sep).join("/"));

// Sends the visitor to the storage when MEDIA_URL is set. The API never reads the file from there.
const redirectTo = (res, file) => {
  const mediaUrl = getMediaUrl();
  if (!mediaUrl) return false;
  res.set("Cache-Control", REDIRECT_CACHE_CONTROL);
  res.redirect(302, `${mediaUrl}/${file}`);
  return true;
};

const redirectToMedia = (res, exerciseId, imageIndex) =>
  redirectTo(res, `${MEDIA_PREFIX}/${encodeURIComponent(exerciseId)}/${imageIndex}.jpg`);

const redirectAnimationToMedia = (res, exerciseId) =>
  redirectTo(res, `${ANIMATIONS_PREFIX}/${encodeURIComponent(exerciseId)}.webp`);

// For the direct address of the files, /exercises/{id}/{index}.jpg.
const mediaRedirect = (req, res, next) => {
  const [, exerciseId, imageIndex] = req.path.match(/^\/([^/]+)\/(\d+)\.jpg$/) || [];
  if (!exerciseId || !getMediaUrl()) return next();
  let id;
  try {
    id = decodeURIComponent(exerciseId);
  } catch {
    return next();
  }
  if (!findImage(id, imageIndex)) return next();
  return redirectToMedia(res, id, imageIndex);
};

module.exports = {
  ANIMATIONS_DIRECTORY, ANIMATIONS_PREFIX, IMAGES_DIRECTORY, MEDIA_PREFIX, REDIRECT_CACHE_CONTROL,
  findAnimation, findImage, getMediaUrl, listAnimations, listImages, mediaRedirect,
  redirectAnimationToMedia, redirectToMedia,
};
