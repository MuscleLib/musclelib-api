const { sources, exercises } = require("../animations/credits.json");

const ANIMATION_FILE = "animation.webp";

// The licenses ask for the credit wherever the animation appears, so it travels with the address.
const getAnimation = (exerciseId) => {
  if (!Object.hasOwn(exercises, exerciseId)) return null;
  return { path: `${exerciseId}/${ANIMATION_FILE}`, ...sources[exercises[exerciseId].source] };
};

const countAnimations = () => Object.keys(exercises).length;

module.exports = { ANIMATION_FILE, countAnimations, getAnimation };
