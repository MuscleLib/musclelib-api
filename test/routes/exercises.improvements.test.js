const fs = require("fs");
const path = require("path");
const express = require("express");
const request = require("supertest");

const Exercise = require("../../api/Exercise");
const exerciseRoutes = require("../../api/exerciseRoutes");
const imageRoutes = require("../../api/imageRoutes");
const { DATA_CACHE_CONTROL, IMAGE_CACHE_CONTROL } = require("../../api/httpCache");
const { resetSearchIndex } = require("../../api/searchIndexCache");
const missingInstructions = require("../../api/missingInstructions");
const { serializeExercise } = require("../../api/routes/exercises/shared");

jest.mock("../../api/translationCache");
const { getTranslations } = require("../../api/translationCache");

const app = express();
app.use("/api/exercises", imageRoutes, exerciseRoutes);
const get = (url) => request(app).get(`/api/exercises${url}`);

const catalog = Array.from({ length: 120 }, (_, index) => ({
  _id: String(index),
  id: `Squat_${index}`,
  name: { en: `Squat ${index}`, pt: `Agachamento ${index}` },
  primaryMuscles: ["traps"],
  secondaryMuscles: [],
  images: [],
}));

beforeEach(() => {
  resetSearchIndex();
  getTranslations.mockResolvedValue({
    muscle_translations: { traps: { en: "traps", pt: "trapézio", es: "trapecios" } },
  });
  jest.spyOn(Exercise, "countDocuments").mockResolvedValue(catalog.length);
  jest.spyOn(Exercise, "find").mockImplementation(() => {
    const query = { lean: jest.fn().mockResolvedValue(catalog) };
    for (const method of ["sort", "skip", "limit", "select"]) query[method] = jest.fn(() => query);
    return query;
  });
});
afterEach(() => jest.restoreAllMocks());

describe("search pagination", () => {
  it("limits results to 50 by default and reports the total", async () => {
    const { body } = await get("/search?query=squat&lang=en");
    expect(body).toMatchObject({ total: 120, page: 0, limit: 50 });
    expect(body.exercises).toHaveLength(50);
  });

  it("returns consecutive pages without repeating exercises", async () => {
    const pages = await Promise.all(
      [0, 1, 2].map((page) => get(`/search?query=squat&lang=en&limit=50&page=${page}`)),
    );
    const ids = pages.flatMap(({ body }) => body.exercises.map(({ id }) => id));
    expect(pages.map(({ body }) => body.exercises.length)).toEqual([50, 50, 20]);
    expect(new Set(ids).size).toBe(120);
    expect((await get("/search?query=squat&page=9")).body.exercises).toEqual([]);
  });

  it.each(["limit=0", "limit=101", "limit=abc", "page=-1", "limit=1&limit=2"])(
    "rejects %s", async (parameters) => {
      expect((await get(`/search?query=squat&${parameters}`)).status).toBe(400);
    },
  );
});

describe("CDN cache", () => {
  it.each(["?lang=pt", "/search?query=squat&lang=en"])("stores %s", async (url) => {
    expect((await get(url)).headers["cache-control"]).toBe(DATA_CACHE_CONTROL);
  });

  it("does not store responses that depend on Accept-Language", async () => {
    const { headers } = await get("?limit=1").set("Accept-Language", "pt-BR");
    expect(headers["cache-control"]).toBeUndefined();
    expect(headers.vary).toContain("Accept-Language");
  });

  it("does not store errors or empty searches", async () => {
    for (const url of ["?lang=pt&limit=0", "?lang=pt&primaryMuscles=x", "/search?query=zzzzqqqq&lang=pt"]) {
      expect((await get(url)).headers["cache-control"]).toBeUndefined();
    }
  });

  it("stores images", async () => {
    const response = await get("/Body_Tricep_Press/1.jpg");
    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe(IMAGE_CACHE_CONTROL);
  });
});

describe("conditional requests", () => {
  it("answers 304 while the data is the same, and 200 for another language", async () => {
    const { headers } = await get("?lang=pt&limit=1");
    const repeat = (url) => get(url).set("If-None-Match", headers.etag);
    expect((await repeat("?lang=pt&limit=1")).status).toBe(304);
    expect((await repeat("?lang=en&limit=1")).status).toBe(200);
  });
});

describe("catalog fixes", () => {
  it("accepts current and previous Portuguese labels", async () => {
    for (const label of ["trapézio", "armadilhas"]) {
      const response = await get(`?lang=pt&primaryMuscles=${encodeURIComponent(label)}`);
      expect(response.status).toBe(200);
      expect(response.body[0].primaryMuscles).toEqual(["trapézio"]);
      expect(Exercise.find).toHaveBeenLastCalledWith({ primaryMuscles: { $in: ["traps"] } });
    }
    expect((await get("?lang=en&primaryMuscles=armadilhas")).status).toBe(400);
  });

  it("fills empty instructions but preserves stored ones", () => {
    const base = { _id: "1", id: "Push_Press", name: { en: "Push Press" }, images: ["x"] };
    const empty = { en: [], pt: [], es: [] };
    expect(serializeExercise({ ...base, instructions: empty }, "pt", null).instructions)
      .toEqual(missingInstructions.Push_Press.pt);
    expect(serializeExercise({ ...base, instructions: { ...empty, pt: ["Passo"] } }, "pt", null).instructions)
      .toEqual(["Passo"]);
    expect(serializeExercise(base, "pt", ["name"])).not.toHaveProperty("instructions");
  });

  it("has a file for every image in the catalog", () => {
    const directory = path.resolve(__dirname, "../../exercises");
    const missing = fs.readdirSync(directory)
      .filter((file) => file.endsWith(".json"))
      .flatMap((file) => JSON.parse(fs.readFileSync(path.join(directory, file), "utf8")).images)
      .filter((image) => !fs.existsSync(path.join(directory, image)));
    expect(missing).toEqual([]);
  });
});
