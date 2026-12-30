const fs = require("fs");

const { setImageCache } = require("../../httpCache");
const { IMAGES_DIRECTORY, findImage, redirectToMedia } = require("../../media");
const suggestExerciseId = require("../../suggestExerciseId");
const { errorMessages, getHeaderLanguage } = require("./shared");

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

  const imagePath = findImage(exerciseName, imageIndex);
  if (!imagePath) {
    return res.status(400).json({ message: errorMessages.notFoundImage[lang] });
  }

  if (redirectToMedia(res, exerciseName, imageIndex)) return;
  setImageCache(res);
  res.sendFile(imagePath);
};
