const openApi = require("../openapi.json");
const { version } = require("../package.json");
const exerciseRoutes = require("../api/exerciseRoutes");
const imageRoutes = require("../api/imageRoutes");
const { filterableFields, validFields, validListParameters } = require("../api/routes/exercises/shared");

const parameterNames = (path) =>
  (openApi.paths[path].get.parameters || []).map(({ $ref }) => $ref.split("/").pop());

describe("OpenAPI document", () => {
  it("matches the package version", () => expect(openApi.info.version).toBe(version));

  it("documents every exercise route", () => {
    const documented = Object.keys(openApi.paths)
      .filter((path) => path.startsWith("/api/exercises"))
      .map((path) => path.replace("/api/exercises", "").replace(/\{[^}]+\}/g, "{}") || "/");
    const registered = [...exerciseRoutes.stack, ...imageRoutes.stack]
      .filter(({ route }) => route)
      .map(({ route }) => route.path.replace(/:\w+/g, "{}"));
    expect(documented.sort()).toEqual(registered.sort());
  });

  it("lists the parameters accepted by the routes", () => {
    expect(parameterNames("/api/exercises").sort()).toEqual([...validListParameters].sort());
    expect(parameterNames("/api/exercises/search")).toEqual(expect.arrayContaining([...filterableFields]));
  });

  it("lists the selectable fields", () => {
    expect([...openApi.components.parameters.fields.schema.items.enum].sort()).toEqual([...validFields].sort());
  });

  it("resolves every reference", () => {
    for (const [, reference] of JSON.stringify(openApi).matchAll(/"\$ref":"#\/([^"]+)"/g)) {
      expect(reference.split("/").reduce((node, key) => node?.[key], openApi)).toBeDefined();
    }
  });
});
