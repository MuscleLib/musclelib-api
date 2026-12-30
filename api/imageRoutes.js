const express = require("express");

const getExerciseImage = require("./routes/exercises/image");

// Apart from the other exercise routes because images do not need the database.
const router = express.Router();

router.get("/:exerciseName/:imageIndex.jpg", getExerciseImage);

module.exports = router;
