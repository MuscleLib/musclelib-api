const DEFAULT_DOCS_URL = "https://musclelib-docs.vercel.app";

// DOCS is the documented name; DOCS_BASE is the one configured on Vercel.
// Falling back to the public site avoids redirecting visitors to "undefined/".
const getDocsUrl = (env = process.env) => {
  const configured = [env.DOCS, env.DOCS_BASE]
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .find((value) => /^https?:\/\//i.test(value));

  return `${(configured || DEFAULT_DOCS_URL).replace(/\/+$/, "")}/`;
};

module.exports = { DEFAULT_DOCS_URL, getDocsUrl };
