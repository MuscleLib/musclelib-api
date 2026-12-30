const express = require("express");

const listExercises = require("./routes/exercises/list");
const searchExercises = require("./routes/exercises/search");
const getExerciseFilters = require("./routes/exercises/filters");
const getExercise = require("./routes/exercises/detail");

const router = express.Router();

router.get("/", listExercises);
router.get("/search", searchExercises);
router.get("/filters", getExerciseFilters);
router.get("/:exerciseId", getExercise);

module.exports = router;
