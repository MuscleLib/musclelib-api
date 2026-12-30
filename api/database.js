const mongoose = require("mongoose");
const { errorMessages, getHeaderLanguage, logInternalError } = require("./routes/exercises/shared");

const CONNECTION_ATTEMPTS = 2;
const SERVER_SELECTION_TIMEOUT_MS = 8000;
let connection = null;

// One connection per process. A failure is forgotten, so the next call tries again;
// after the first success the MongoDB driver takes care of reconnecting.
const connectDatabase = () => {
  connection ??= mongoose
    .connect(process.env.MONGODB_URI, {
      dbName: process.env.MONGODB_NAME,
      socketTimeoutMS: 30000,
      serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
    })
    .catch((error) => {
      connection = null;
      throw error;
    });
  return connection;
};

// Vercel can pause the process in the middle of a connection. When it wakes up, the
// time limit has already passed and that attempt fails, although the database is fine.
const requireDatabase = async (req, res, next) => {
  for (let attempt = 1; attempt <= CONNECTION_ATTEMPTS; attempt += 1) {
    try {
      await connectDatabase();
      return next();
    } catch (error) {
      logInternalError(`[database] Connection attempt ${attempt} failed`, error);
    }
  }

  const lang = getHeaderLanguage(req.headers["accept-language"]);
  res.set("Retry-After", "5").status(503).json({ message: errorMessages.databaseUnavailable[lang] });
};

module.exports = { CONNECTION_ATTEMPTS, connectDatabase, requireDatabase };
