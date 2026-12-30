const mongoose = require("mongoose");
const request = require("supertest");

const Exercise = require("../api/Exercise");

let app;
let connect;

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(Exercise, "countDocuments").mockResolvedValue(873);
  connect = jest.spyOn(mongoose, "connect");
  // A new process: no connection yet.
  jest.isolateModules(() => {
    jest.doMock("mongoose", () => mongoose);
    jest.doMock("../api/Exercise", () => Exercise);
    app = require("../dest/server");
  });
});

afterEach(() => jest.restoreAllMocks());

const failure = new Error("mongodb://user:secret@internal-host");

describe("database connection", () => {
  it("tries again when a connection fails, without the caller noticing", async () => {
    connect.mockRejectedValueOnce(failure).mockResolvedValue(mongoose);
    const response = await request(app).get("/stats");
    expect(response.status).toBe(200);
    expect(connect).toHaveBeenCalledTimes(2);
  });

  it("answers 503 when the database is down and recovers later", async () => {
    connect.mockRejectedValue(failure);
    const response = await request(app).get("/api/exercises?lang=pt").set("Accept-Language", "pt-BR");
    expect(response.status).toBe(503);
    expect(response.headers["retry-after"]).toBe("5");
    expect(response.headers["cache-control"]).toBeUndefined();
    expect(response.body.message).toContain("banco de dados");
    expect(JSON.stringify(response.body)).not.toContain("secret");

    connect.mockResolvedValue(mongoose);
    expect((await request(app).get("/stats")).status).toBe(200);
  });

  it("shares one connection between requests", async () => {
    connect.mockResolvedValue(mongoose);
    await Promise.all([1, 2, 3].map(() => request(app).get("/stats")));
    expect(connect).toHaveBeenCalledTimes(1);
  });
});

describe("routes that do not need the database", () => {
  it.each([
    ["/api/exercises/Barbell_Squat/0.jpg", 200],
    ["/api/exercises/Barbell_Squat/7.jpg", 400],
    ["/api/exercises/Barbell_Squat/..%2F..%2FBarbell_Curl%2F0.jpg", 400],
    ["/api/exercises/..%2Fexercises%2FBarbell_Curl/0.jpg", 400],
    ["/api/ping", 200],
    ["/openapi.json", 200],
    ["/nothing", 404],
  ])("%s answers %i", async (url, status) => {
    expect((await request(app).get(url)).status).toBe(status);
    expect(connect).not.toHaveBeenCalled();
  });
});
