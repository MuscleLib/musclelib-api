const fs = require("fs");
const path = require("path");

const { setImageCache } = require("../../httpCache");
const suggestExerciseId = require("../../suggestExerciseId");
const { errorMessages, getHeaderLanguage } = require("./shared");

const IMAGES_DIRECTORY = path.join(__dirname, "../../../exercises");

// Every exercise has a folder named after its ID. The files only change with a deploy.
const exerciseIds = new Set(
  fs.readdirSync(IMAGES_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name),
);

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

  // Digits only, so the address can never leave the folder of the exercise.
  const imagePath = path.join(IMAGES_DIRECTORY, exerciseName, `${imageIndex}.jpg`);
  if (!/^\d+$/.test(imageIndex) || !fs.existsSync(imagePath)) {
    return res.status(400).json({ message: errorMessages.notFoundImage[lang] });
  }

  setImageCache(res);
  res.sendFile(imagePath);
};
