const { findSlugByLegacyLabel } = require("../../portugueseVocabulary");
const {
  errorMessages,
  filterableFields,
  findSlugsByLocalizedValue,
  getLocalizedOptions,
} = require("./shared");

// Maps each filterable field to its translation collection.
const FILTERABLE_FIELD_TO_COLLECTION = {
  force:           "force_translations",
  level:           "level_translations",
  mechanic:        "mechanic_translations",
  category:        "category_translations",
  equipment:       "equipment_translations",
  primaryMuscles:  "muscle_translations",
  secondaryMuscles:"muscle_translations",
};

// mechanic only accepted its stored slug (for example, "compound") before it was
// localized. Existing callers may still send that slug with lang=pt or lang=es,
// so it remains a fallback after the labels in the selected language.
const SLUG_FALLBACK_FIELDS = new Set(["mechanic"]);

const findFilterSlugs = (translations, field, value, lang) => {
  const collection = FILTERABLE_FIELD_TO_COLLECTION[field];
  const slugs = findSlugsByLocalizedValue(translations, collection, value, lang);
  if (slugs.length === 0 && lang === "pt") {
    const legacySlug = findSlugByLegacyLabel(collection, value);
    if (legacySlug) return [legacySlug];
  }
  if (slugs.length > 0 || !SLUG_FALLBACK_FIELDS.has(field) || typeof value !== "string") {
    return slugs;
  }
  return Object.hasOwn(translations[collection] || {}, value) ? [value] : [];
};

// Resolves the localized filters of a request to stored slugs, by field.
const resolveFilterSlugs = (translations, query, lang) => {
  const slugsByField = {};

  for (const field of filterableFields) {
    if (query[field] === undefined) continue;
    const slugs = findFilterSlugs(translations, field, query[field], lang);
    if (slugs.length === 0) {
      const options = getLocalizedOptions(translations, FILTERABLE_FIELD_TO_COLLECTION[field], lang);
      return {
        error: {
          status: 400,
          body: {
            message: errorMessages.invalidValue[lang].replace("${key}", field),
            availableOptions: options,
            // Misspelled name kept for existing callers.
            avaliableOptions: options,
          },
        },
      };
    }
    slugsByField[field] = slugs;
  }

  return { slugsByField };
};

// Matches hydrated exercises, whose slugs were already replaced by translations.
const createHydratedMatcher = (translations, slugsByField, lang) => {
  const labelsByField = Object.entries(slugsByField).map(([field, slugs]) => {
    const labels = translations[FILTERABLE_FIELD_TO_COLLECTION[field]] || {};
    return [field, new Set(slugs.map((slug) => labels[slug]?.[lang]))];
  });

  return (exercise) =>
    labelsByField.every(([field, labels]) =>
      [exercise[field]?.[lang]].flat().some((label) => labels.has(label)),
    );
};

const hasLocalizedFilters = (query) => filterableFields.some((field) => query[field] !== undefined);

module.exports = { createHydratedMatcher, hasLocalizedFilters, resolveFilterSlugs };
