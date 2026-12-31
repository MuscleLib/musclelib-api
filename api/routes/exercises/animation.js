const { setImageCache } = require("../../httpCache");
const { findAnimation, redirectAnimationToMedia } = require("../../media");
const exerciseIds = require("../../exerciseIds");
const suggestExerciseId = require("../../suggestExerciseId");
const { errorMessages, getHeaderLanguage } = require("./shared");

module.exports = (req, res) => {
  const { exerciseName } = req.params;
  const lang = getHeaderLanguage(req.headers["accept-language"]);

  if (!exerciseIds.has(exerciseName)) {
    const suggestion = suggestExerciseId(exerciseName, [...exerciseIds]);
    return res.status(400).json({
      message: errorMessages.invalidValue[lang].replace("${key}", "exerciseName"),
      availableOptions: suggestion ? [suggestion] : [errorMessages.noSugestions[lang]],
    });
  }

  const animationPath = findAnimation(exerciseName);
  if (!animationPath) {
    return res.status(404).json({ message: errorMessages.noAnimation[lang] });
  }

  if (redirectAnimationToMedia(res, exerciseName)) return;
  setImageCache(res);
  res.sendFile(animationPath);
};
