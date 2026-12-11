import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import type { Types } from "mongoose";
import request from "supertest";
import { createApp } from "../../src/app";
import { getUserModel, type Role } from "../../src/auth/user.model";
import { connectTestDatabase, signingKey, testEmail } from "./atlas";

export function dateIn(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

export async function apiFixture() {
  const connection = await connectTestDatabase();
  const prefix = `T${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
  const users = getUserModel(connection);
  const userIds: Types.ObjectId[] = [];
  const api = request(createApp({ connection, jwtSecret: signingKey }));
  let count = 0;

  async function account(role: Role = "user") {
    const user = await users.create({
      name: "Fixture",
      email: testEmail(),
      passwordHash: "not-used",
      role,
    });
    userIds.push(user._id);
    return jwt.sign({}, signingKey, {
      issuer: "event-ticket-booking",
      subject: user.id,
      expiresIn: "1h",
    });
  }
  function eventInput(overrides = {}) {
    return {
      code: `${prefix}-${++count}`,
      name: `${prefix} Gala`,
      venue: `${prefix} Hall`,
      category: "Music",
      startsAt: dateIn(2),
      ticketPrice: 12.35,
      availableSeats: 5,
      ...overrides,
    };
  }
  async function addEvent(admin: string, overrides = {}) {
    const input = eventInput(overrides);
    const response = await api
      .post("/api/events")
      .auth(admin, { type: "bearer" })
      .send(input)
      .expect(201);
    return response.body.event.id as string;
  }
  async function close() {
    try {
      await connection
        .collection("bookings")
        .deleteMany({ user: { $in: userIds } });
      await connection
        .collection("events")
        .deleteMany({ code: { $regex: `^${prefix}-` } });
      await users.deleteMany({ _id: { $in: userIds } });
    } finally {
      await connection.close();
    }
  }
  return { api, prefix, connection, account, eventInput, addEvent, close };
}
