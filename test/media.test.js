const request = require("supertest");

const app = require("../dest/server");
const { IMAGE_CACHE_CONTROL } = require("../api/httpCache");
const { REDIRECT_CACHE_CONTROL } = require("../api/media");

const MEDIA_URL = "https://media.example.com";
const addresses = ["/api/exercises/Barbell_Squat/1.jpg", "/exercises/Barbell_Squat/1.jpg"];

afterEach(() => { delete process.env.MEDIA_URL; });

describe("photos", () => {
  it.each(addresses)("%s comes from the project without MEDIA_URL", async (address) => {
    const response = await request(app).get(address);
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("image/jpeg");
    expect(response.headers["cache-control"]).toBe(IMAGE_CACHE_CONTROL);
  });

  it.each(addresses)("%s goes to the storage with MEDIA_URL", async (address) => {
    process.env.MEDIA_URL = `${MEDIA_URL}/`;
    const response = await request(app).get(address);
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(`${MEDIA_URL}/exercises/v1/Barbell_Squat/1.jpg`);
    expect(response.headers["cache-control"]).toBe(REDIRECT_CACHE_CONTROL);
    expect(response.headers["access-control-allow-origin"]).toBe("*");
  });

  it("ignores an address that is not a URL", async () => {
    process.env.MEDIA_URL = "undefined";
    expect((await request(app).get(addresses[0])).status).toBe(200);
  });

  it("does not send unknown photos or other files to the storage", async () => {
    process.env.MEDIA_URL = MEDIA_URL;
    expect((await request(app).get("/api/exercises/Barbell_Squat/7.jpg")).status).toBe(400);
    expect((await request(app).get("/api/exercises/barbell_squatt/0.jpg")).status).toBe(400);
    expect((await request(app).get("/exercises/Barbell_Squat/7.jpg")).status).toBe(404);
    expect((await request(app).get("/exercises/..%2Fexercises%2FBarbell_Squat/0.jpg")).status).not.toBe(302);
    expect((await request(app).get("/exercises/Barbell_Squat.json")).status).toBe(200);
  });
});
