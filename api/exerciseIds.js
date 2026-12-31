const fs = require("fs");

const { IMAGES_DIRECTORY } = require("./media");

// Every exercise has a folder named after its ID. The files only change with a deploy.
module.exports = new Set(
  fs.readdirSync(IMAGES_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name),
);
