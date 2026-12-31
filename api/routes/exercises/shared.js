const fs = require("fs");
const path = require("path");

const { getAnimation } = require("../../animations");
const missingInstructions = require("../../missingInstructions");

const maxLimit = 100;
const maxPaginationValue = Number.MAX_SAFE_INTEGER;

const errorMessages = {
  invalidLang: {
    en: "Invalid language. Use 'en', 'pt' or 'es'.",
    es: "Idioma no válido. Use 'en', 'pt' o 'es'.",
    pt: "Idioma inválido. Use 'en', 'pt' ou 'es'.",
  },
  invalideParametters: {
    en: "The field(s) parameter(s) cannot be empty. Valid fields are:",
    pt: "O(s) parâmetro(s) de campo(s) não pode(m) estar vazio(s). Campos válidos são:",
    es: "El/los parámetro(s) de campo(s) no puede(n) estar vacío(s). Los campos válidos son:",
  },
  invalidFields: {
    en: "Invalid field(s). Valid fields are:",
    pt: "Campo(s) inválido(s). Campos válidos são:",
    es: "Campo(s) no válido(s). Los campos válidos son:",
  },
  invalidQueryParameters: {
    en: "Invalid query parameter(s). Valid parameters are:",
    pt: "Parâmetro(s) de consulta inválido(s). Parâmetros válidos são:",
    es: "Parámetro(s) de consulta no válido(s). Los parámetros válidos son:",
  },
  missingQuery: {
    en: "Please provide a search term.",
    pt: "Por favor, insira um termo de pesquisa.",
    es: "Por favor, introduzca un término de búsqueda.",
  },
  invalideParamettersPageLimit: {
    en: "The 'page' and 'limit' parameters cannot be empty.",
    pt: "Os parâmetros 'page' e 'limit' não podem estar vazios.",
    es: "Los parámetros 'page' y 'limit' no pueden estar vacíos.",
  },
  invalidPage: {
    en: "parameter 'page' is invalid. use a value greater than or equal to 0.",
    pt: "Parâmetro 'page' inválido. use um valor maior ou igual a 0.",
    es: "Parámetro 'page' no válido. use un valor mayor o igual a 0.",
  },
  invalidLimit: {
    en: "parameter 'limit' is invalid. use a value greater than 0.",
    pt: "Parâmetro 'limit' inválido. use um valor maior que 0",
    es: "Parámetro 'limit' no válido. use un valor mayor que 0",
  },
  pageTooLarge: {
    en: `The 'page' parameter must not exceed ${maxPaginationValue}.`,
    pt: `O parâmetro 'page' não pode exceder ${maxPaginationValue}.`,
    es: `El parámetro 'page' no puede superar ${maxPaginationValue}.`,
  },
  limitTooLarge: {
    en: `The 'limit' parameter must not exceed ${maxLimit}.`,
    pt: `O parâmetro 'limit' não pode exceder ${maxLimit}.`,
    es: `El parámetro 'limit' no puede superar ${maxLimit}.`,
  },
  offsetTooLarge: {
    en: "The pagination offset (page * limit) is too large. With this limit, page must not exceed ${maxPage}.",
    pt: "O deslocamento da paginação (page * limit) é muito grande. Com este limite, page não pode exceder ${maxPage}.",
    es: "El desplazamiento de paginación (page * limit) es demasiado grande. Con este límite, page no puede superar ${maxPage}.",
  },
  invalidValue: {
    en: "The ${key} provided is incorrect or does not exist in the database. Try:",
    pt: "O ${key} inserido está incorreto ou não existe no banco de dados. Tente:",
    es: "El ${key} proporcionado es incorrecto o no existe en la base de datos. Pruebe:",
  },
  resultesFound: {
    en: "Exercises found:",
    pt: "Exercícios encontrados:",
    es: "Ejercicios encontrados:",
  },
  noResults: {
    en: "No exercises found.",
    pt: "Nenhum exercício encontrado.",
    es: "No se encontraron ejercicios.",
  },
  noTranslation: {
    en: "Exercise not available in the selected language. Try:",
    pt: "Exercício não disponível no idioma selecionado. Tente:",
    es: "El ejercicio no está disponible en el idioma seleccionado. Pruebe:",
  },
  noSugestions: {
    en: "No suggestions available.",
    pt: "Nenhuma sugestão disponível.",
    es: "No hay sugerencias disponibles.",
  },
  fetchError: {
    en: "Error fetching exercises.",
    pt: "Erro ao buscar os exercícios.",
    es: "Error al obtener los ejercicios.",
  },
  searchError: {
    en: "Error searching exercises.",
    pt: "Erro ao buscar exercícios.",
    es: "Error al buscar ejercicios.",
  },
  exerciseNotFound: {
    en: "Exercise not found.",
    pt: "Exercício não encontrado.",
    es: "Ejercicio no encontrado.",
  },
  databaseUnavailable: {
    en: "The database is unavailable right now. Try again in a few seconds.",
    pt: "O banco de dados está indisponível agora. Tente de novo em alguns segundos.",
    es: "La base de datos no está disponible ahora. Inténtelo de nuevo en unos segundos.",
  },
  routeNotFound: {
    en: "Route not found. See the documentation: https://musclelib-docs.vercel.app",
    pt: "Rota não encontrada. Consulte a documentação: https://musclelib-docs.vercel.app",
    es: "Ruta no encontrada. Consulte la documentación: https://musclelib-docs.vercel.app",
  },
  badRequest: {
    en: "Invalid request.",
    pt: "Requisição inválida.",
    es: "Solicitud no válida.",
  },
  serverError: {
    en: "Internal server error.",
    pt: "Erro interno no servidor.",
    es: "Error interno del servidor.",
  },
  notFoundImage: {
    en: "image not found in the database, check the name and try again",
    pt: "Imagem não encontrada no banco de dados, verifique o nome e tente novamente",
    es: "Imagen no encontrada en la base de datos, compruebe el nombre e inténtelo de nuevo",
  },
  noAnimation: {
    en: "This exercise does not have an animation yet.",
    pt: "Este exercício ainda não tem animação.",
    es: "Este ejercicio todavía no tiene animación.",
  },
};

const supportedLanguages = ["en", "pt", "es"];
const defaultLanguage = "en";
const defaultPage = 0;
const defaultLimit = 50;

const validFields = [
  "force",
  "level",
  "mechanic",
  "equipment",
  "primaryMuscles",
  "secondaryMuscles",
  "instructions",
  "category",
  "images",
  "animation",
  "name",
  "id",
];
const validFieldSet = new Set(validFields);

// Ordered as documented, since the unknown-parameter error lists them.
const filterableFields = [
  "force",
  "level",
  "mechanic",
  "equipment",
  "category",
  "primaryMuscles",
  "secondaryMuscles",
];

// Stored scalar fields matched by exact equality instead of a localized label.
const directFilterFields = ["id"];
const directFilterFieldSet = new Set(directFilterFields);

// Every query parameter accepted by the exercise list; anything else is rejected.
const validListParameters = [
  "lang",
  "page",
  "limit",
  "fields",
  ...filterableFields,
  ...directFilterFields,
];
const validListParameterSet = new Set(validListParameters);

const languageSet = new Set(supportedLanguages);
const excludedExtractedValues = new Set(supportedLanguages);
const localizedExerciseFields = [
  "name",
  "force",
  "level",
  "mechanic",
  "equipment",
  "primaryMuscles",
  "secondaryMuscles",
  "instructions",
  "category",
];

const fuseOptions = {
  includeScore: true,
  threshold: 0.4,
  keys: ["name.en", "name.pt", "name.es"],
};

const defaultImageFormatter = (exercise) => exercise.images;
const sourceExerciseCache = new Map();
const logInternalError = (context, err) => {
  // Do not log exception messages, which can contain connection strings or query data.
  console.error(context, {
    name: typeof err?.name === "string" ? err.name : "Error",
    code: typeof err?.code === "string" || typeof err?.code === "number" ? err.code : undefined,
  });
};

const formatValidFields = () => `${validFields.join(", ")}.`;
const formatValidListParameters = () => `${validListParameters.join(", ")}.`;
const validationError = (message, extraBody = {}) => ({
  error: {
    status: 400,
    body: {
      message,
      ...extraBody,
    },
  },
});

const getHeaderLanguage = (acceptLanguage = "") => {
  if (typeof acceptLanguage !== "string") return defaultLanguage;

  const preferences = acceptLanguage.split(",").map((entry) => {
    const [tag, ...parameters] = entry.trim().toLowerCase().split(";");
    const qualityParameter = parameters.find((parameter) => parameter.trim().startsWith("q="));
    const quality = qualityParameter === undefined ? 1 : Number(qualityParameter.trim().slice(2));
    return { lang: tag.trim().split("-")[0], quality };
  });

  return preferences
    .filter(({ lang, quality }) => languageSet.has(lang) && quality > 0 && quality <= 1)
    .sort((a, b) => b.quality - a.quality)[0]?.lang || defaultLanguage;
};

const getErrorLanguage = (requestedLang, acceptLanguage) => {
  if (languageSet.has(requestedLang)) {
    return requestedLang;
  }

  const headerLanguage = getHeaderLanguage(acceptLanguage);
  return languageSet.has(headerLanguage) ? headerLanguage : defaultLanguage;
};

const parseLanguage = (requestedLang, acceptLanguage) => {
  const lang = requestedLang || getHeaderLanguage(acceptLanguage);

  if (!languageSet.has(lang)) {
    return validationError(
      errorMessages.invalidLang[getErrorLanguage(lang, acceptLanguage)],
    );
  }

  return { lang };
};

const parseFields = (rawFields, lang) => {
  if (rawFields === undefined) {
    return { fields: null };
  }

  if (rawFields === "") {
    return validationError(
      `${errorMessages.invalideParametters[lang]} ${formatValidFields()}`,
    );
  }

  if (typeof rawFields !== "string") {
    return validationError(
      `${errorMessages.invalidFields[lang]} ${formatValidFields()}`,
    );
  }

  const fields = rawFields.split(",").map((field) => field.trim());
  const invalidFields = fields.filter((field) => !validFieldSet.has(field));

  if (invalidFields.length > 0) {
    return validationError(
      `${errorMessages.invalidFields[lang]} ${formatValidFields()}`,
      {
        invalidFields,
      },
    );
  }

  return { fields };
};

// Rejects unknown names, including operator-shaped keys such as "force[$ne]",
// and repeated direct filters before anything reaches MongoDB.
const parseListParameters = (query, lang) => {
  const invalidParameters = Object.entries(query)
    .filter(
      ([key, value]) =>
        !validListParameterSet.has(key) ||
        (directFilterFieldSet.has(key) && typeof value !== "string"),
    )
    .map(([key]) => key);

  if (invalidParameters.length > 0) {
    return validationError(
      `${errorMessages.invalidQueryParameters[lang]} ${formatValidListParameters()}`,
      {
        invalidParameters,
      },
    );
  }

  return {};
};

const parsePagination = (pageParam, limitParam, lang) => {
  if (pageParam === "" || limitParam === "") {
    return validationError(errorMessages.invalideParamettersPageLimit[lang]);
  }

  // Repeated parameters are arrays; reject them instead of silently choosing one.
  if (pageParam !== undefined && typeof pageParam !== "string") {
    return validationError(errorMessages.invalidPage[lang]);
  }
  if (limitParam !== undefined && typeof limitParam !== "string") {
    return validationError(errorMessages.invalidLimit[lang]);
  }

  // Accept decimal digit strings only. parseInt alone accepts values like "10abc".
  if (pageParam !== undefined && !/^\d+$/.test(pageParam)) {
    return validationError(errorMessages.invalidPage[lang]);
  }
  if (limitParam !== undefined && !/^\d+$/.test(limitParam)) {
    return validationError(errorMessages.invalidLimit[lang]);
  }

  const page = pageParam === undefined ? defaultPage : Number(pageParam);
  const limit = limitParam === undefined ? defaultLimit : Number(limitParam);

  if (!Number.isSafeInteger(page) || page < 0) {
    return validationError(
      page > maxPaginationValue
        ? errorMessages.pageTooLarge[lang]
        : errorMessages.invalidPage[lang],
    );
  }
  if (limit > maxLimit) {
    return validationError(errorMessages.limitTooLarge[lang]);
  }
  if (!Number.isSafeInteger(limit) || limit < 1) {
    return validationError(errorMessages.invalidLimit[lang]);
  }

  if (!Number.isSafeInteger(page * limit)) {
    return validationError(errorMessages.offsetTooLarge[lang].replace(
      "${maxPage}", String(Math.floor(maxPaginationValue / limit)),
    ));
  }

  return { page, limit };
};

const isLanguageMarker = (value) => languageSet.has(value);

const isCorruptLocalizedValue = (value) => {
  if (isLanguageMarker(value)) {
    return true;
  }

  if (Array.isArray(value)) {
    return value.length > 0 && value.every((item) => isLanguageMarker(item));
  }

  if (value && typeof value === "object") {
    return supportedLanguages.some(
      (lang) => value[lang] !== undefined && isCorruptLocalizedValue(value[lang]),
    );
  }

  return false;
};

const resolveLocalizedValue = (value, lang, seen = new Set()) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  if (seen.has(value)) {
    return value;
  }

  seen.add(value);

  const directValue = value[lang];
  if (directValue !== undefined) {
    const resolvedDirectValue = resolveLocalizedValue(directValue, lang, seen);

    if (!isCorruptLocalizedValue(resolvedDirectValue)) {
      return resolvedDirectValue;
    }
  }

  for (const fallbackLanguage of supportedLanguages) {
    const fallbackValue = value[fallbackLanguage];

    if (fallbackValue === undefined || fallbackValue === directValue) {
      continue;
    }

    const resolvedFallbackValue = resolveLocalizedValue(fallbackValue, lang, seen);

    if (!isCorruptLocalizedValue(resolvedFallbackValue)) {
      return resolvedFallbackValue;
    }
  }

  return directValue !== undefined ? directValue : value;
};

const extractValues = (data, lang) => {
  return data
    .flatMap((item) => {
      if (Array.isArray(item)) {
        return item;
      }
      if (item && typeof item === "object") {
        return resolveLocalizedValue(item, lang);
      }
      return item;
    })
    .filter(
      (item) => typeof item === "string" && !excludedExtractedValues.has(item),
    );
};

const localizeValue = (value, lang) => resolveLocalizedValue(value, lang);

const getSourceExercise = (exerciseId) => {
  if (!exerciseId) {
    return null;
  }

  if (sourceExerciseCache.has(exerciseId)) {
    return sourceExerciseCache.get(exerciseId);
  }

  const sourcePath = path.resolve(__dirname, "../../../exercises", `${exerciseId}.json`);

  try {
    const sourceExercise = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
    sourceExerciseCache.set(exerciseId, sourceExercise);
    return sourceExercise;
  } catch {
    sourceExerciseCache.set(exerciseId, null);
    return null;
  }
};

// Only fills a list that was loaded and is empty in every language.
const fillMissingInstructions = (exercise) => {
  const { id, instructions } = exercise;
  if (!instructions || !Object.hasOwn(missingInstructions, id)) return exercise;

  const lists = Array.isArray(instructions)
    ? [instructions]
    : supportedLanguages.map((lang) => instructions[lang]);
  if (lists.some((list) => list?.length > 0)) return exercise;

  return { ...exercise, instructions: missingInstructions[id] };
};

const normalizeExerciseData = (storedExercise) => {
  const exercise = fillMissingInstructions(storedExercise);
  const sourceExercise = getSourceExercise(exercise.id);

  if (!sourceExercise) {
    return exercise;
  }

  const normalizedExercise = { ...exercise };

  localizedExerciseFields.forEach((field) => {
    const resolvedEnglishValue = localizeValue(normalizedExercise[field], "en");
    const resolvedPortugueseValue = localizeValue(normalizedExercise[field], "pt");

    if (
      isCorruptLocalizedValue(resolvedEnglishValue) &&
      isCorruptLocalizedValue(resolvedPortugueseValue)
    ) {
      normalizedExercise[field] = sourceExercise[field];
      return;
    }

    if (isCorruptLocalizedValue(normalizedExercise[field])) {
      normalizedExercise[field] = {
        en: resolvedEnglishValue,
        pt: resolvedPortugueseValue,
      };
    }
  });

  if (!Array.isArray(normalizedExercise.images) || normalizedExercise.images.length === 0) {
    normalizedExercise.images = sourceExercise.images || buildImagePaths(exercise.id);
  }

  return normalizedExercise;
};

const buildImagePaths = (exerciseId) => [
  `${exerciseId}/0.jpg`,
  `${exerciseId}/1.jpg`,
];

const setSerializedField = (result, exercise, field, lang, imageFormatter) => {
  if (field === "name") {
    return;
  }

  if (field === "images") {
    result.images = imageFormatter(exercise);
    return;
  }

  if (field === "animation") {
    result.animation = getAnimation(exercise.id);
    return;
  }

  if (exercise[field] !== undefined) {
    result[field] = localizeValue(exercise[field], lang);
  }
};

const serializeSelectedFields = (exercise, lang, fields, imageFormatter) => {
  const result = {
    _id: exercise._id,
    name: localizeValue(exercise.name, lang),
  };

  fields.forEach((field) =>
    setSerializedField(result, exercise, field, lang, imageFormatter),
  );
  return result;
};

const serializeExercise = (exercise, lang, fields, options = {}) => {
  const imageFormatter = options.imageFormatter || defaultImageFormatter;
  const normalizedExercise = normalizeExerciseData(exercise);

  if (fields) {
    return serializeSelectedFields(normalizedExercise, lang, fields, imageFormatter);
  }

  const serializedExercise = {
    ...normalizedExercise,
    _id: normalizedExercise._id,
    images: imageFormatter(normalizedExercise),
    animation: getAnimation(normalizedExercise.id),
    id: normalizedExercise.id,
  };

  localizedExerciseFields.forEach((field) => {
    serializedExercise[field] = localizeValue(normalizedExercise[field], lang);
  });

  return serializedExercise;
};

// Maps scalar enumerable fields to their translation collection name.
const FIELD_TO_COLLECTION = {
  force:     "force_translations",
  level:     "level_translations",
  mechanic:  "mechanic_translations",
  equipment: "equipment_translations",
  category:  "category_translations",
};

// Converts a slug-based exercise (as stored in MongoDB after migration) back to
// the multilingual { en, pt } shape expected by serializeExercise / normalizeExerciseData.
const hydrateExercise = (exercise, translations) => {
  const hydrated = { ...exercise };

  for (const [field, collection] of Object.entries(FIELD_TO_COLLECTION)) {
    const slug = exercise[field];
    if (slug) {
      const t = translations[collection]?.[slug];
      hydrated[field] = t || { en: slug, pt: slug };
    }
  }

  const muscleCache = translations["muscle_translations"] || {};
  for (const field of ["primaryMuscles", "secondaryMuscles"]) {
    const slugs = exercise[field] || [];
    hydrated[field] = {
      en: slugs.map((s) => muscleCache[s]?.en || s),
      pt: slugs.map((s) => muscleCache[s]?.pt || s),
      es: slugs.map((s) => muscleCache[s]?.es || s),
    };
  }

  return hydrated;
};

// Different stored slugs can share a display label in the selected language.
const findSlugsByLocalizedValue = (translations, collection, value, lang) =>
  Object.entries(translations[collection] || {})
    .filter(([, translation]) => translation[lang] === value)
    .map(([slug]) => slug);

// Returns all localized display values for a collection in the requested language.
const getLocalizedOptions = (translations, collection, lang) =>
  Object.values(translations[collection] || {})
    .map((t) => t[lang])
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

module.exports = {
  buildImagePaths,
  defaultLanguage,
  directFilterFields,
  errorMessages,
  extractValues,
  filterableFields,
  findSlugsByLocalizedValue,
  fuseOptions,
  getErrorLanguage,
  getHeaderLanguage,
  getLocalizedOptions,
  hydrateExercise,
  maxLimit,
  logInternalError,
  parseFields,
  parseLanguage,
  parseListParameters,
  parsePagination,
  normalizeExerciseData,
  serializeExercise,
  supportedLanguages,
  validFields,
  validListParameters,
};
