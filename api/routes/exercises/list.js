const Exercise = require("../../Exercise");
const { setDataCache } = require("../../httpCache");
const { getTranslations } = require("../../translationCache");
const { resolveFilterSlugs } = require("./filterQuery");

const {
  directFilterFields,
  errorMessages,
  hydrateExercise,
  parseFields,
  parseLanguage,
  parseListParameters,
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
  const skip = page * limit;

  const parsedParameters = parseListParameters(req.query, lang);
  if (parsedParameters.error) {
    return res.status(parsedParameters.error.status).json(parsedParameters.error.body);
  }

  try {
    const translations = await getTranslations();

    const resolvedFilters = resolveFilterSlugs(translations, req.query, lang);
    if (resolvedFilters.error) {
      return res.status(resolvedFilters.error.status).json(resolvedFilters.error.body);
    }

    // Only known fields and validated scalar values may enter the MongoDB query.
    // $in supports label collisions for both scalar fields and muscle arrays.
    const filters = Object.fromEntries(
      Object.entries(resolvedFilters.slugsByField).map(([field, slugs]) => [field, { $in: slugs }]),
    );
    for (const field of directFilterFields) {
      // parseListParameters only allows a single string for direct filters.
      if (req.query[field] !== undefined) filters[field] = { $eq: req.query[field] };
    }

    const query = Exercise.find(filters).sort({ _id: 1 }).skip(skip).limit(limit);
    if (fields) {
      // Keep the fields used by localization and source-data recovery.
      const projection = Object.fromEntries(
        ["_id", "id", "name", "images", ...fields].map((field) => [field, 1]),
      );
      query.select(projection);
    }
    const [exercises, total] = await Promise.all([
      query.lean(),
      Exercise.countDocuments(filters),
    ]);
    res.set("X-Total-Count", String(total));

    if (exercises.length === 0) {
      return res.status(404).json({ message: errorMessages.noResults[lang] });
    }

    setDataCache(req, res);
    res.json(
      exercises.map((exercise) =>
        serializeExercise(hydrateExercise(exercise, translations), lang, fields),
      ),
    );
  } catch (err) {
    logInternalError("[exercise-list] Failed to fetch exercises", err);
    res.status(500).json({
      message: errorMessages.fetchError[lang],
    });
  }
};
