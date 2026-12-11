import express from "express";
import jwt from "jsonwebtoken";
import { Types, type Connection } from "mongoose";
import request from "supertest";
import { promoteUser } from "../src/auth/admin";
import { getUserModel } from "../src/auth/user.model";
import { authenticate, requireAdmin } from "../src/middleware/authorization";
import { errorHandler } from "../src/middleware/http";
import { connectTestDatabase, signingKey, testEmail } from "./support/atlas";

const email = testEmail();
let connection: Connection;
let app: express.Express;
let userId: string;

beforeAll(async () => {
  connection = await connectTestDatabase();
  const users = getUserModel(connection);
  const user = await users.create({
    name: "Tester",
    email,
    passwordHash: "unused-in-this-suite",
  });
  userId = user.id;
  app = express();
  app.use(authenticate(users, signingKey));
  app.get("/protected", (_req, res) => {
    res.sendStatus(204);
  });
  app.get("/admin", requireAdmin, (_req, res) => {
    res.sendStatus(204);
  });
  app.use(errorHandler);
}, 30_000);

afterAll(async () => {
  if (!connection) return;
  try {
    await connection.collection("users").deleteOne({ email });
  } finally {
    await connection.close();
  }
});

function token(
  expiresIn = 3600,
  sub = userId,
  issuer = "event-ticket-booking",
) {
  return jwt.sign({ role: "admin" }, signingKey, {
    issuer,
    subject: sub,
    expiresIn,
  });
}

it("accepts a valid token for an existing user", async () => {
  await request(app)
    .get("/protected")
    .auth(token(), { type: "bearer" })
    .expect(204);
});

it("rejects a missing, invalid, expired, wrong-issuer, or orphaned token", async () => {
  await request(app).get("/protected").expect(401);
  const invalid = [
    "bogus",
    token(-1),
    token(3600, new Types.ObjectId().toString()),
    token(3600, userId, "other"),
  ];
  for (const value of invalid) {
    await request(app)
      .get("/protected")
      .auth(value, { type: "bearer" })
      .expect(401);
  }
});

it("looks up the persisted role and grants access only after trusted promotion", async () => {
  const bearer = token();
  await request(app).get("/admin").auth(bearer, { type: "bearer" }).expect(403);
  await expect(
    promoteUser(getUserModel(connection), email.toUpperCase()),
  ).resolves.toBe(true);
  await request(app).get("/admin").auth(bearer, { type: "bearer" }).expect(204);
  await expect(
    promoteUser(getUserModel(connection), testEmail()),
  ).resolves.toBe(false);
});
