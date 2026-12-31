const fs = require("fs");
const path = require("path");
const request = require("supertest");

const app = require("../dest/server");
const { exercises, sources } = require("../animations/credits.json");
const { getAnimation } = require("../api/animations");
const exerciseIds = require("../api/exerciseIds");
const { IMAGE_CACHE_CONTROL } = require("../api/httpCache");
const { ANIMATIONS_DIRECTORY, listAnimations } = require("../api/media");
const { serializeExercise } = require("../api/routes/exercises/shared");

const MEDIA_URL = "https://media.example.com";
const address = "/api/exercises/Barbell_Curl/animation.webp";

afterEach(() => { delete process.env.MEDIA_URL; });

describe("animation files", () => {
  it("each one belongs to an exercise and has a complete credit", () => {
    expect(listAnimations().sort()).toEqual(Object.keys(exercises).map((id) => `${id}.webp`).sort());
    for (const [id, { source }] of Object.entries(exercises)) {
      expect(exerciseIds.has(id)).toBe(true);
      expect(sources[source]).toEqual({
        author: expect.any(String), license: expect.stringMatching(/^CC BY/),
        licenseUrl: expect.stringMatching(/^https:/), sourceUrl: expect.stringMatching(/^https:/),
      });
    }
  });

  it("each one is an animated WebP", () => {
    for (const file of listAnimations()) {
      const header = fs.readFileSync(path.join(ANIMATIONS_DIRECTORY, file)).subarray(0, 64).toString("latin1");
      expect([file, header.slice(0, 4), header.slice(8, 12), header.includes("ANIM")]).toEqual([file, "RIFF", "WEBP", true]);
    }
  });
});

describe("animation field", () => {
  const exercise = { _id: "1", id: "Barbell_Squat", name: { en: "Barbell Squat" }, images: ["Barbell_Squat/0.jpg"] };

  it("brings the address and the credit", () => {
    const expected = { path: "Barbell_Squat/animation.webp", ...sources["open-exercises-3d"] };
    expect(serializeExercise(exercise, "en").animation).toEqual(expected);
    expect(serializeExercise(exercise, "en", ["animation"])).toEqual({ _id: "1", name: "Barbell Squat", animation: expected });
    expect(serializeExercise(exercise, "en", ["images"])).not.toHaveProperty("animation");
  });

  it("is null without an animation", () => {
    expect(getAnimation("Childs_Pose")).toBeNull();
    expect(getAnimation("constructor")).toBeNull();
  });
});

describe("animation route", () => {
  it("comes from the project without MEDIA_URL", async () => {
    const response = await request(app).get(address);
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("image/webp");
    expect(response.headers["cache-control"]).toBe(IMAGE_CACHE_CONTROL);
  });

  it("goes to the storage with MEDIA_URL", async () => {
    process.env.MEDIA_URL = MEDIA_URL;
    const response = await request(app).get(address);
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(`${MEDIA_URL}/animations/v1/Barbell_Curl.webp`);
  });

  it("explains what is missing", async () => {
    process.env.MEDIA_URL = MEDIA_URL;
    const missing = await request(app).get("/api/exercises/Childs_Pose/animation.webp").set("Accept-Language", "pt-BR");
    expect([missing.status, missing.body.message]).toEqual([404, "Este exercício ainda não tem animação."]);
    const unknown = await request(app).get("/api/exercises/barbell_curll/animation.webp");
    expect([unknown.status, unknown.body.availableOptions]).toEqual([400, ["Barbell_Curl"]]);
  });
});
