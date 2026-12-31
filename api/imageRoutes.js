const express = require("express");

const getExerciseAnimation = require("./routes/exercises/animation");
const getExerciseImage = require("./routes/exercises/image");

// Apart from the other exercise routes because these files do not need the database.
const router = express.Router();

router.get("/:exerciseName/animation.webp", getExerciseAnimation);
router.get("/:exerciseName/:imageIndex.jpg", getExerciseImage);

module.exports = router;
