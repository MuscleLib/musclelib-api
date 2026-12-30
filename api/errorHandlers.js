const { errorMessages, getHeaderLanguage, logInternalError } = require("./routes/exercises/shared");

const notFoundHandler = (req, res) => {
  const lang = getHeaderLanguage(req.headers["accept-language"]);
  res.status(404).json({ message: errorMessages.routeNotFound[lang], path: req.path });
};

// Express identifies error handlers by their four parameters.
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  const lang = getHeaderLanguage(req.headers["accept-language"]);
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) logInternalError("[server] Unhandled error", err);
  res.status(status).json({
    message: status === 500 ? errorMessages.serverError[lang] : errorMessages.badRequest[lang],
  });
};

module.exports = { errorHandler, notFoundHandler };
