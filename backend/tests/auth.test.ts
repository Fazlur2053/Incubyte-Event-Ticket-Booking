import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import type { Connection } from "mongoose";
import request from "supertest";
import { createApp } from "../src/app";
import { connectTestDatabase, signingKey, testEmail } from "./support/atlas";

const account = {
  name: "Test User",
  email: testEmail(),
  password: "safe example password",
};
const emails = [account.email];
let connection: Connection;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  connection = await connectTestDatabase();
  app = createApp({ connection, jwtSecret: signingKey });
}, 30_000);

afterAll(async () => {
  if (!connection) return;
  try {
    await connection.collection("users").deleteMany({ email: { $in: emails } });
  } finally {
    await connection.close();
  }
});

it("registers a regular user, hashes the password, and returns an expiring token", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({ ...account, email: account.email.toUpperCase(), role: "admin" })
    .expect(201);
  expect(response.body.user).toEqual({
    id: expect.any(String),
    name: account.name,
    email: account.email,
    role: "user",
  });
  expect(response.text).not.toContain("passwordHash");
  const claims = jwt.verify(response.body.token, signingKey, {
    algorithms: ["HS256"],
  });
  expect(claims).toMatchObject({
    sub: response.body.user.id,
    exp: expect.any(Number),
  });
  const persisted = await connection
    .collection("users")
    .findOne({ email: account.email });
  expect(persisted).not.toHaveProperty("password");
  expect(await bcrypt.compare(account.password, persisted?.passwordHash)).toBe(
    true,
  );
});

it("rejects email duplicates even if their letter case differs", async () => {
  const email = testEmail();
  emails.push(email);
  await request(app)
    .post("/api/auth/register")
    .send({ ...account, email })
    .expect(201);
  const response = await request(app)
    .post("/api/auth/register")
    .send({ ...account, email: email.toUpperCase() })
    .expect(409);
  expect(response.body.error.message).toMatch(/email/i);
});

it.each([
  { name: "" },
  { email: "invalid" },
  { password: "tiny" },
  { password: "é".repeat(37) },
])("rejects invalid registration input", async (changes) => {
  await request(app)
    .post("/api/auth/register")
    .send({ ...account, ...changes })
    .expect(400);
});

it("logs in with valid credentials and returns a safe user profile", async () => {
  const email = testEmail();
  emails.push(email);
  const registered = await request(app)
    .post("/api/auth/register")
    .send({ ...account, email })
    .expect(201);
  const response = await request(app)
    .post("/api/auth/login")
    .send({ email: email.toUpperCase(), password: account.password })
    .expect(200);
  expect(response.body.user).toEqual(registered.body.user);
  expect(response.body.token).toEqual(expect.any(String));
});

it("rejects incorrect passwords and unknown accounts without revealing which failed", async () => {
  const email = testEmail();
  emails.push(email);
  await request(app)
    .post("/api/auth/register")
    .send({ ...account, email })
    .expect(201);
  const wrong = await request(app)
    .post("/api/auth/login")
    .send({ email, password: "wrong password" })
    .expect(401);
  const unknown = await request(app)
    .post("/api/auth/login")
    .send({ email: testEmail(), password: "wrong password" })
    .expect(401);
  expect(unknown.body).toEqual(wrong.body);
});

it("rejects malformed login input", async () => {
  await request(app)
    .post("/api/auth/login")
    .send({ email: { $ne: null }, password: account.password })
    .expect(400);
});
