const { setDataCache } = require("../../httpCache");
const { getSearchIndex } = require("../../searchIndexCache");
const { getTranslations } = require("../../translationCache");
const { createHydratedMatcher, hasLocalizedFilters, resolveFilterSlugs } = require("./filterQuery");
const {
  buildImagePaths,
  errorMessages,
  parseFields,
  parseLanguage,
  parsePagination,
  serializeExercise,
  logInternalError,
} = require("./shared");

module.exports = async (req, res) => {
  const parsedLanguage = parseLanguage(req.query.lang, req.headers["accept-language"]);
  if (parsedLanguage.error) {
    return res.status(parsedLanguage.error.status).json(parsedLanguage.error.body);
  }

  const { lang } = parsedLanguage;
  const parsedFields = parseFields(req.query.fields, lang);
  if (parsedFields.error) {
    return res.status(parsedFields.error.status).json(parsedFields.error.body);
  }

  const { fields } = parsedFields;
  const parsedPagination = parsePagination(req.query.page, req.query.limit, lang);
  if (parsedPagination.error) {
    return res.status(parsedPagination.error.status).json(parsedPagination.error.body);
  }

  const { page, limit } = parsedPagination;
  const { query } = req.query;

  if (!query) {
    return res.status(400).json({ message: errorMessages.missingQuery[lang] });
  }

  try {
    const translations = hasLocalizedFilters(req.query) ? await getTranslations() : {};
    const { error, slugsByField } = resolveFilterSlugs(translations, req.query, lang);
    if (error) return res.status(error.status).json(error.body);

    const fuse = await getSearchIndex();
    const results = fuse.search(query);

    if (results.length === 0) {
      const closestMatch = fuse.search(query, { limit: 1 })[0];
      return res.json({
        message: `${errorMessages.noResults[lang]} ${closestMatch ? closestMatch.item.name[lang] : `${errorMessages.noSugestions[lang]}`}`,
      });
    }

    const filteredResults = results.filter((result) => result.item.name[lang]);

    if (filteredResults.length === 0) {
      return res.json({
        message: `${errorMessages.noTranslation[lang]} ${results[0].item.name.en}`,
      });
    }

    const matchesFilters = createHydratedMatcher(translations, slugsByField, lang);
    const matches = filteredResults.filter((result) => matchesFilters(result.item));
    const matchedExercises = matches.slice(page * limit, (page + 1) * limit).map((result) =>
      serializeExercise(result.item, lang, fields, {
        imageFormatter: (exercise) => buildImagePaths(exercise.id),
      }),
    );

    setDataCache(req, res);
    res.json({ total: matches.length, page, limit, exercises: matchedExercises });
  } catch (err) {
    logInternalError("[exercise-search] Failed to search exercises", err);
    res.status(500).json({
      message: errorMessages.searchError[lang],
    });
  }
};
