const express = require("express");
const request = require("supertest");

const fs = require("fs");
const mongoose = require("mongoose");
const Exercise = require("../../api/Exercise");
const exerciseRoutes = require("../../api/exerciseRoutes");
const { buildExercise, exercisesFixture } = require("../fixtures/exercises.fixture");

jest.mock("../../api/translationCache");
const { getTranslations } = require("../../api/translationCache");

const buildTranslations = () => ({
  force_translations:     { push: { en: "push", pt: "empurrar" } },
  level_translations:     { expert: { en: "expert", pt: "avancado" } },
  mechanic_translations:  { compound: { en: "compound", pt: "composto" } },
  equipment_translations: { kettlebells: { en: "kettlebells", pt: "kettlebells" } },
  category_translations:  { strength: { en: "strength", pt: "forca" } },
  muscle_translations:    {
    chest:     { en: "chest",     pt: "peito"   },
    shoulders: { en: "shoulders", pt: "ombros"  },
    triceps:   { en: "triceps",   pt: "triceps" },
  },
});

const createFindStub = (exercise) => ({
  sort() { return this; },
  select() { return this; },
  skip() { return this; },
  limit() { return this; },
  async lean() { return [exercise]; },
});

const createFindOneStub = (exercise) => ({
  async lean() { return exercise; },
});

const createTranslationModelStub = (collection, response) => {
  if (!mongoose.models[collection]) {
    mongoose.models[collection] = {};
  }
  mongoose.models[collection].find = jest.fn(() => ({
    lean: jest.fn().mockResolvedValue(response),
  }));
};

describe("exercise routes", () => {
  let app;
  let originalFind;
  let originalFindOne;
  let originalExistsSync;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use("/api/exercises", exerciseRoutes);

    originalFind = Exercise.find;
    originalFindOne = Exercise.findOne;
    originalExistsSync = fs.existsSync;
  });

  afterAll(() => {
    Exercise.find = originalFind;
    Exercise.findOne = originalFindOne;
    fs.existsSync = originalExistsSync;
  });

  const seedStubs = () => {
    const exercise = buildExercise();
    getTranslations.mockResolvedValue(buildTranslations());
    Exercise.findOne = () => createFindOneStub(exercise);
    Exercise.find = () => createFindStub(exercise);
    jest.spyOn(Exercise, "countDocuments").mockResolvedValue(1);
  };

  it("returns 400 for an invalid language in list endpoint", async () => {
    const response = await request(app).get("/api/exercises?lang=fr");
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid language. Use 'en', 'pt' or 'es'.");
  });

  it("returns 400 for empty fields in list endpoint", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises?fields=");
    expect(response.status).toBe(400);
    expect(response.body.message).toContain("The field(s) parameter(s) cannot be empty.");
  });

  it("returns 400 for invalid fields in list endpoint", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises?fields=equipment,unknown");
    expect(response.status).toBe(400);
    expect(response.body.invalidFields).toEqual(["unknown"]);
  });

  it("returns 400 for invalid page values", async () => {
    const response = await request(app).get("/api/exercises?page=-1");
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "parameter 'page' is invalid. use a value greater than or equal to 0."
    );
  });

  it.each([
    ["limit=1000000", "The 'limit' parameter must not exceed 100."],
    ["limit=10abc", "parameter 'limit' is invalid. use a value greater than 0."],
    ["page=1abc", "parameter 'page' is invalid. use a value greater than or equal to 0."],
    ["page=-1", "parameter 'page' is invalid. use a value greater than or equal to 0."],
    ["page=9007199254740992", "The 'page' parameter must not exceed 9007199254740991."],
    ["limit=1&limit=2", "parameter 'limit' is invalid. use a value greater than 0."],
  ])("rejects invalid pagination input %s", async (query, message) => {
    const response = await request(app).get(`/api/exercises?${query}`);
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(message);
  });

  it("returns a stable error without exposing database details", async () => {
    getTranslations.mockResolvedValue(buildTranslations());
    Exercise.find = jest.fn(() => ({
      sort() { return this; },
      skip() { return this; },
      limit() { return this; },
      async lean() { throw new Error("mongodb://user:secret@internal-host"); },
    }));
    const errorLog = jest.spyOn(console, "error").mockImplementation(() => {});

    const response = await request(app).get("/api/exercises");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: "Error fetching exercises." });
    expect(JSON.stringify(response.body)).not.toContain("secret");
    expect(errorLog).toHaveBeenCalledWith(
      "[exercise-list] Failed to fetch exercises",
      { name: "Error", code: undefined },
    );
  });

  it("filters by force", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises?force=push");
    expect(response.status).toBe(200);
    expect(response.body[0].force).toBe("push");
  });

  it("filters by level", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises?level=expert");
    expect(response.status).toBe(200);
    expect(response.body[0].level).toBe("expert");
  });

  it("filters by localized mechanic", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises?mechanic=composto&lang=pt");
    expect(response.status).toBe(200);
    expect(response.body[0].mechanic).toBe("composto");
  });

  it("returns 400 for unknown query parameters", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises?muscle=chest");
    expect(response.status).toBe(400);
    expect(response.body.invalidParameters).toEqual(["muscle"]);
  });

  it("filters by equipment", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises?equipment=kettlebells");
    expect(response.status).toBe(200);
    expect(response.body[0].equipment).toBe("kettlebells");
  });

  it("filters by category", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises?category=strength");
    expect(response.status).toBe(200);
    expect(response.body[0].category).toBe("strength");
  });

  it("filters by primaryMuscles", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises?primaryMuscles=chest");
    expect(response.status).toBe(200);
    expect(response.body[0].primaryMuscles).toEqual(["chest"]);
  });

  it("filters by secondaryMuscles", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises?secondaryMuscles=triceps");
    expect(response.status).toBe(200);
    expect(response.body[0].secondaryMuscles).toEqual(["shoulders", "triceps"]);
  });

  it("returns 400 for invalid primaryMuscles filter", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises?primaryMuscles=invalid");
    expect(response.status).toBe(400);
    expect(Array.isArray(response.body.avaliableOptions)).toBe(true);
    expect(response.body.avaliableOptions).toContain("chest");
  });

  it("returns localized filter options without listing exercises", async () => {
    createTranslationModelStub("force_translations", [
      { translations: { en: "push", pt: "empurrar" } },
    ]);
    createTranslationModelStub("level_translations", [
      { translations: { en: "expert", pt: "avancado" } },
    ]);
    createTranslationModelStub("mechanic_translations", [
      { translations: { en: "compound", pt: "composto" } },
    ]);
    createTranslationModelStub("category_translations", [
      { translations: { en: "strength", pt: "forca" } },
    ]);
    createTranslationModelStub("equipment_translations", [
      { translations: { en: "kettlebells", pt: "kettlebells" } },
    ]);
    createTranslationModelStub("muscle_translations", [
      { translations: { en: "chest", pt: "peito" } },
    ]);

    const response = await request(app).get("/api/exercises/filters?lang=pt");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      force: ["empurrar"],
      level: ["avancado"],
      mechanic: ["composto"],
      category: ["forca"],
      equipment: ["kettlebells"],
      primaryMuscles: ["peito"],
      secondaryMuscles: ["peito"],
    });
  });

  it("searches exercises by query", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises/search?query=Plyo");
    expect(response.status).toBe(200);
    expect(response.body.exercises[0].name).toBe("Plyo Kettlebell Pushups");
  });

  it("returns 400 when search query is missing", async () => {
    seedStubs();
    const response = await request(app).get("/api/exercises/search");
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Please provide a search term.");
  });

  it("returns 400 when image is missing", async () => {
    seedStubs();
    fs.existsSync = () => false;
    const response = await request(app).get(
      "/api/exercises/Plyo_Kettlebell_Pushups/0.jpg"
    );
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "image not found in the database, check the name and try again"
    );
  });

  it("returns a suggested exercise id when the image exercise is not found", async () => {
    Exercise.findOne = () => createFindOneStub(null);
    Exercise.find = jest.fn(() => ({
      lean: jest.fn().mockResolvedValue(exercisesFixture),
    }));

    const response = await request(app).get("/api/exercises/barbell_not_found/0.jpg");

    expect(response.status).toBe(400);
    expect(response.body.message).toContain("exerciseName");
    expect(response.body.availableOptions).toEqual(["Barbell_Rollout_from_Bench"]);
  });
});
