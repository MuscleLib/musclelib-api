const { setImageCache } = require("../../httpCache");
const exerciseIds = require("../../exerciseIds");
const { findImage, redirectToMedia } = require("../../media");
const suggestExerciseId = require("../../suggestExerciseId");
const { errorMessages, getHeaderLanguage } = require("./shared");

module.exports = (req, res) => {
  const { exerciseName, imageIndex } = req.params;
  const lang = getHeaderLanguage(req.headers["accept-language"]);

  if (!exerciseIds.has(exerciseName)) {
    const suggestion = suggestExerciseId(exerciseName, [...exerciseIds]);
    return res.status(400).json({
      message: errorMessages.invalidValue[lang].replace("${key}", "exerciseName"),
      availableOptions: suggestion ? [suggestion] : [errorMessages.noSugestions[lang]],
    });
  }

  const imagePath = findImage(exerciseName, imageIndex);
  if (!imagePath) {
    return res.status(400).json({ message: errorMessages.notFoundImage[lang] });
  }

  if (redirectToMedia(res, exerciseName, imageIndex)) return;
  setImageCache(res);
  res.sendFile(imagePath);
};
