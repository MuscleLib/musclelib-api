const { DEFAULT_DOCS_URL, getDocsUrl } = require("../api/docsUrl");

describe("documentation URL", () => {
  it.each([
    [{}, `${DEFAULT_DOCS_URL}/`],
    [{ DOCS: "undefined" }, `${DEFAULT_DOCS_URL}/`],
    [{ DOCS_BASE: "https://docs.example.com" }, "https://docs.example.com/"],
    [{ DOCS: " https://a.example.com/ ", DOCS_BASE: "https://b.example.com" }, "https://a.example.com/"],
  ])("resolves %j", (env, expected) => {
    expect(getDocsUrl(env)).toBe(expected);
  });
});
