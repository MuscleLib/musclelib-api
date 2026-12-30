// Reviewed Brazilian Portuguese terminology. It takes precedence over the
// machine-translated labels stored in MongoDB (for example, "armadilhas" for traps).
// Keys are the stable slugs stored in exercises, never the translated labels.
const vocabulary = {
  equipment_translations: { ez_curl_bar: "barra W" },
  category_translations: {
    powerlifting: "powerlifting",
    strongman: "strongman",
  },
  muscle_translations: {
    abductors: "abdutores",
    calves: "panturrilhas",
    traps: "trapézio",
  },
};

// Labels served before the review. Filters still accept them so that existing
// callers with lang=pt keep working; responses and /filters use the new labels.
const legacyLabels = {
  equipment_translations: { "barra de enrolar e-z": "ez_curl_bar" },
  category_translations: {
    "homem forte": "strongman",
    "levantamento de peso": "powerlifting",
  },
  muscle_translations: {
    armadilhas: "traps",
    raptores: "abductors",
    vitelos: "calves",
  },
};

const getPortugueseTranslation = (collection, key, fallback) =>
  vocabulary[collection]?.[key] || fallback;

const findSlugByLegacyLabel = (collection, label) => {
  const labels = legacyLabels[collection] || {};
  return Object.hasOwn(labels, label) ? labels[label] : null;
};

module.exports = { findSlugByLegacyLabel, getPortugueseTranslation };
