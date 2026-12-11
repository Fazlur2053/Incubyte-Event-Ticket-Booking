import express from "express";
import { createConnection } from "mongoose";
import request from "supertest";
import { createApp } from "../src/app";
import { errorHandler, invalidInput, withBody } from "../src/middleware/http";

const connection = createConnection();
const app = createApp({ connection, jwtSecret: "test" });
afterAll(() => connection.close());

it("returns a consistent JSON error for unknown routes", async () => {
  const response = await request(app).get("/api/missing").expect(404);
  expect(response.body).toEqual({
    error: { code: "NOT_FOUND", message: "Route not found." },
  });
});

it("returns a safe validation error for malformed JSON", async () => {
  const response = await request(app)
    .post("/api/missing")
    .type("json")
    .send("{")
    .expect(400);
  expect(response.body.error.code).toBe("INVALID_INPUT");
  expect(response.text).not.toContain("SyntaxError");
});

it("rejects an oversized request body", async () => {
  const response = await request(app)
    .post("/api/missing")
    .send({ value: "x".repeat(110_000) })
    .expect(413);
  expect(response.body.error.code).toBe("PAYLOAD_TOO_LARGE");
});

it("rejects invalid input before invoking the route handler", async () => {
  const application = express();
  const handler = jest.fn();
  application.post(
    "/",
    withBody(() => {
      throw invalidInput("Invalid value.");
    }, handler),
  );
  application.use(errorHandler);

  const response = await request(application).post("/").expect(400);
  expect(response.body.error.message).toBe("Invalid value.");
  expect(handler).not.toHaveBeenCalled();
});

it("redacts unexpected failures", async () => {
  const application = express();
  application.get("/", async () => {
    throw new Error("private database details");
  });
  application.use(errorHandler);

  const response = await request(application).get("/").expect(500);
  expect(response.body).toEqual({
    error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred." },
  });
});
