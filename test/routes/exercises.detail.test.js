const express = require("express");
const request = require("supertest");
const cors = require("cors");
const Exercise = require("../../api/Exercise");
const exerciseRoutes = require("../../api/exerciseRoutes");
const { errorHandler, notFoundHandler } = require("../../api/errorHandlers");
const { DATA_CACHE_CONTROL } = require("../../api/httpCache");
const { resetSearchIndex } = require("../../api/searchIndexCache");
const { buildExercise } = require("../fixtures/exercises.fixture");

jest.mock("../../api/translationCache");
jest.mock("../../api/Translation", () => () => ({
  find: () => ({ lean: async () => [{ key: "x", translations: { en: "label" } }] }),
}));
const { getTranslations } = require("../../api/translationCache");

const app = express();
app.use(cors({ exposedHeaders: ["X-Total-Count"] }));
app.use("/api/exercises", exerciseRoutes);
app.get("/broken", () => { throw new Error("secret detail"); });
app.use(notFoundHandler);
app.use(errorHandler);

const catalog = ["Barbell_Squat", "Goblet_Squat", "Push_Press"].map((id, index) => ({
  ...buildExercise(),
  _id: String(index),
  id,
  name: { en: id.replace("_", " "), pt: `Exercício ${id.replace("_", " ")}` },
  level: index === 1 ? "beginner" : "expert",
  primaryMuscles: index === 2 ? ["shoulders"] : ["quadriceps", "glutes"],
}));

beforeEach(() => {
  resetSearchIndex();
  getTranslations.mockResolvedValue({
    level_translations: {
      beginner: { en: "beginner", pt: "iniciante" },
      expert: { en: "expert", pt: "avançado" },
    },
    muscle_translations: {
      quadriceps: { en: "quadriceps", pt: "quadríceps" },
      glutes: { en: "glutes", pt: "glúteos" },
      shoulders: { en: "shoulders", pt: "ombros" },
    },
  });
  jest.spyOn(Exercise, "findOne").mockImplementation(({ id }) => ({
    lean: async () => catalog.find((exercise) => exercise.id === id.$eq) ?? null,
  }));
  jest.spyOn(Exercise, "countDocuments").mockResolvedValue(873);
  jest.spyOn(Exercise, "find").mockImplementation(() => {
    const query = { lean: async () => catalog };
    for (const method of ["sort", "skip", "limit", "select"]) query[method] = () => query;
    return query;
  });
});
afterEach(() => jest.restoreAllMocks());

describe("GET /api/exercises/:id", () => {
  it("returns one localized exercise", async () => {
    const response = await request(app).get("/api/exercises/Goblet_Squat?lang=pt");
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: "Goblet_Squat", name: "Exercício Goblet Squat", level: "iniciante",
      primaryMuscles: ["quadríceps", "glúteos"],
    });
    expect(response.headers["cache-control"]).toBe(DATA_CACHE_CONTROL);
  });

  it("selects fields, including id", async () => {
    const { body } = await request(app).get("/api/exercises/Goblet_Squat?lang=en&fields=id,level");
    expect(body).toEqual({ _id: "1", id: "Goblet_Squat", name: "Goblet Squat", level: "beginner" });
  });

  it("suggests the closest ID on a JSON 404", async () => {
    const response = await request(app).get("/api/exercises/Barbel_Squat?lang=pt");
    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      message: "Exercício não encontrado.", availableOptions: ["Barbell_Squat"],
    });
    expect(response.headers["cache-control"]).toBeUndefined();
  });

  it.each(["lang=fr", "fields=unknown"])("rejects %s", async (parameters) => {
    expect((await request(app).get(`/api/exercises/Goblet_Squat?${parameters}`)).status).toBe(400);
  });

  it("keeps the search and filters routes", async () => {
    expect((await request(app).get("/api/exercises/filters?lang=en")).body.level).toEqual(["label"]);
    expect((await request(app).get("/api/exercises/search?query=squat&lang=en")).body.total).toBe(2);
  });
});

describe("filtered search", () => {
  const search = (parameters) => request(app).get("/api/exercises/search").query({ query: "squat", lang: "pt", ...parameters });

  it("applies filters before paginating", async () => {
    const { body } = await search({ level: "iniciante", primaryMuscles: "glúteos", limit: 1 });
    expect(body).toMatchObject({ total: 1, page: 0, limit: 1 });
    expect(body.exercises.map(({ id }) => id)).toEqual(["Goblet_Squat"]);
  });

  it("returns an empty page when no match has the filter", async () => {
    expect((await search({ primaryMuscles: "ombros" })).body).toMatchObject({ total: 0, exercises: [] });
  });

  it("rejects unknown filter values", async () => {
    const response = await search({ level: "expert" });
    expect(response.status).toBe(400);
    expect(response.body.availableOptions).toEqual(["avançado", "iniciante"]);
  });
});

describe("list total and JSON errors", () => {
  it("exposes the total to browsers", async () => {
    const { headers } = await request(app).get("/api/exercises?lang=en&limit=1").set("Origin", "https://example.com");
    expect(headers["x-total-count"]).toBe("873");
    expect(headers["access-control-expose-headers"]).toBe("X-Total-Count");
  });

  it("answers unknown routes in JSON", async () => {
    const response = await request(app).get("/unknown").set("Accept-Language", "pt-BR");
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ message: expect.stringContaining("Rota não encontrada"), path: "/unknown" });
  });

  it("answers malformed URLs and failures in JSON without details", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const malformed = await request(app).get("/api/exercises/%E0%A4%A");
    expect(malformed.status).toBe(400);
    expect(malformed.body.message).toBe("Invalid request.");
    const failure = await request(app).get("/broken");
    expect(failure.status).toBe(500);
    expect(failure.body).toEqual({ message: "Internal server error." });
  });
});
