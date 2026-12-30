const Fuse = require("fuse.js");

// Closest ID for a mistyped one, or null.
const suggestExerciseId = (exerciseId, exerciseIds) => {
  const fuse = new Fuse(exerciseIds, { threshold: 0.4 });
  return fuse.search(exerciseId, { limit: 1 })[0]?.item ?? null;
};

module.exports = suggestExerciseId;
