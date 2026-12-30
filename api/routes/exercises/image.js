const fs = require("fs");
const path = require("path");

const Exercise = require("../../Exercise");
const { setImageCache } = require("../../httpCache");
const suggestExerciseId = require("../../suggestExerciseId");
const { errorMessages, getHeaderLanguage, logInternalError, supportedLanguages } = require("./shared");

module.exports = async (req, res) => {
  const { exerciseName, imageIndex } = req.params;

  const userLang = getHeaderLanguage(req.headers["accept-language"]);
  const lang = supportedLanguages.includes(userLang) ? userLang : "en";

  try {
    const exercise = await Exercise.findOne({ id: exerciseName }).lean();

    if (!exercise) {
      const suggestion = await suggestExerciseId(exerciseName);

      return res.status(400).json({
        message: errorMessages.invalidValue[lang].replace("${key}", "exerciseName"),
        availableOptions: suggestion ? [suggestion] : [errorMessages.noSugestions[lang]],
      });
    }

    const imagePath = path.join(
      __dirname,
      "../../../exercises",
      exercise.id,
      `${imageIndex}.jpg`
    );

    if (!fs.existsSync(imagePath)) {
      return res.status(400).json({
        message: errorMessages.notFoundImage[lang],
      });
    }

    setImageCache(res);
    res.sendFile(imagePath);
  } catch (err) {
    logInternalError("[exercise-image] Failed to fetch image", err);
    res.status(500).json({
      message: errorMessages.fetchError[lang],
    });
  }
};
