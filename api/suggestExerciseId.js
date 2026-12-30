const Fuse = require("fuse.js");
const Exercise = require("./Exercise");

// Closest stored ID for a mistyped one, or null. Only IDs are loaded.
const suggestExerciseId = async (exerciseId) => {
  const exercises = await Exercise.find({}, { _id: 0, id: 1 }).lean();
  const fuse = new Fuse(exercises, { keys: ["id"], threshold: 0.4 });
  return fuse.search(exerciseId, { limit: 1 })[0]?.item.id ?? null;
};

module.exports = suggestExerciseId;
