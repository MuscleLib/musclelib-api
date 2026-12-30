const Exercise = require("../../Exercise");
const { setDataCache } = require("../../httpCache");
const suggestExerciseId = require("../../suggestExerciseId");
const { getTranslations } = require("../../translationCache");
const {
  errorMessages,
  hydrateExercise,
  logInternalError,
  parseFields,
  parseLanguage,
  serializeExercise,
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

  try {
    const { exerciseId } = req.params;
    const [exercise, translations] = await Promise.all([
      Exercise.findOne({ id: { $eq: exerciseId } }).lean(),
      getTranslations(),
    ]);

    if (!exercise) {
      const suggestion = await suggestExerciseId(exerciseId);
      return res.status(404).json({
        message: errorMessages.exerciseNotFound[lang],
        availableOptions: suggestion ? [suggestion] : [],
      });
    }

    setDataCache(req, res);
    res.json(serializeExercise(hydrateExercise(exercise, translations), lang, parsedFields.fields));
  } catch (err) {
    logInternalError("[exercise-detail] Failed to fetch exercise", err);
    res.status(500).json({ message: errorMessages.fetchError[lang] });
  }
};
