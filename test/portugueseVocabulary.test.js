const { findSlugByLegacyLabel } = require("../api/portugueseVocabulary");
const { localizeTranslation } = require("../api/spanishVocabulary");

describe("reviewed Portuguese terminology", () => {
  it("replaces machine-translated labels without mutating stored data", () => {
    const traps = { key: "traps", translations: { en: "traps", pt: "armadilhas", es: "trampas" } };
    expect(localizeTranslation("muscle_translations", traps)).toEqual({
      en: "traps", pt: "trapézio", es: "trapecios",
    });
    expect(traps.translations.pt).toBe("armadilhas");
  });

  it("resolves previous labels only within their own collection", () => {
    expect(findSlugByLegacyLabel("muscle_translations", "raptores")).toBe("abductors");
    expect(findSlugByLegacyLabel("category_translations", "raptores")).toBeNull();
    expect(findSlugByLegacyLabel("muscle_translations", "constructor")).toBeNull();
    expect(findSlugByLegacyLabel("unknown", "raptores")).toBeNull();
  });
});
