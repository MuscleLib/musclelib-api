const { supportedLanguages } = require("./routes/exercises/shared");

// Browsers revalidate; the CDN keeps the response. New deployments start with an
// empty CDN cache, but direct database changes wait for expiration.
const DATA_CACHE_CONTROL =
  "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";
const IMAGE_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400";

// Call only for successful responses, so errors are never stored.
const setDataCache = (req, res) => {
  // Without an explicit lang, the body depends on Accept-Language. Leave it out
  // of the CDN so one visitor's language is never served to another.
  if (supportedLanguages.includes(req.query.lang)) {
    res.set("Cache-Control", DATA_CACHE_CONTROL);
  } else {
    res.vary("Accept-Language");
  }
};

const setImageCache = (res) => res.set("Cache-Control", IMAGE_CACHE_CONTROL);

module.exports = {
  DATA_CACHE_CONTROL,
  IMAGE_CACHE_CONTROL,
  setDataCache,
  setImageCache,
};
