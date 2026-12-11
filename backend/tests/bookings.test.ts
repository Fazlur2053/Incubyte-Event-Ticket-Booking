import { Types } from "mongoose";
import { apiFixture, dateIn } from "./support/api";

let fixture: Awaited<ReturnType<typeof apiFixture>>;
let admin: string;
let owner: string;
let other: string;
const bearer = { type: "bearer" } as const;

beforeAll(async () => {
  fixture = await apiFixture();
  [admin, owner, other] = await Promise.all([
    fixture.account("admin"),
    fixture.account(),
    fixture.account(),
  ]);
}, 30_000);
afterAll(async () => fixture?.close());
afterEach(() => jest.restoreAllMocks());

function book(eventId: string, tickets: unknown, token = owner) {
  return fixture.api
    .post(`/api/events/${eventId}/book`)
    .auth(token, bearer)
    .send({ tickets });
}

function cancel(bookingId: string, token = owner) {
  return fixture.api
    .post(`/api/bookings/${bookingId}/cancel`)
    .auth(token, bearer);
}

async function eventAt(id: string) {
  return fixture.connection
    .collection("events")
    .findOne({ _id: new Types.ObjectId(id) });
}

async function bookTwo(eventId: string) {
  const response = await book(eventId, 2).expect(201);
  return response.body.booking.id as string;
}

it("requires authentication for booking, history, and cancellation", async () => {
  const id = new Types.ObjectId();
  await fixture.api
    .post(`/api/events/${id}/book`)
    .send({ tickets: 1 })
    .expect(401);
  await fixture.api.get("/api/bookings/me").expect(401);
  await fixture.api.post(`/api/bookings/${id}/cancel`).expect(401);
});

it("books tickets, decrements seats, and stores the booking-time price and timestamp", async () => {
  const id = await fixture.addEvent(admin, { ticketPrice: 0.29 });
  const response = await book(id, 3).expect(201);
  expect(response.body.booking).toMatchObject({
    id: expect.any(String),
    eventId: id,
    userId: expect.any(String),
    tickets: 3,
    ticketPrice: 0.29,
    totalPrice: 0.87,
    status: "confirmed",
    bookedAt: expect.any(String),
  });
  expect(await eventAt(id)).toMatchObject({
    availableSeats: 2,
    reservedSeats: 3,
  });
  const saved = await fixture.connection
    .collection("bookings")
    .findOne({ _id: new Types.ObjectId(response.body.booking.id) });
  expect(saved).toMatchObject({
    event: new Types.ObjectId(id),
    totalPriceMinor: 87,
    ticketPriceMinor: 29,
    bookedAt: expect.any(Date),
  });
  expect(saved?.user.toString()).toBe(response.body.booking.userId);
  await fixture.api
    .put(`/api/events/${id}`)
    .auth(admin, bearer)
    .send({ ticketPrice: 99 })
    .expect(200);
  const mine = await fixture.api
    .get("/api/bookings/me")
    .auth(owner, bearer)
    .expect(200);
  expect(mine.body.bookings).toContainEqual(
    expect.objectContaining({
      id: response.body.booking.id,
      totalPrice: 0.87,
      ticketPrice: 0.29,
      event: expect.objectContaining({ ticketPrice: 99 }),
    }),
  );
  const foreign = await fixture.api
    .get("/api/bookings/me")
    .auth(other, bearer)
    .expect(200);
  expect(foreign.body.bookings).toEqual([]);
});

it("rejects invalid quantities and insufficient seats without writing inventory or bookings", async () => {
  const id = await fixture.addEvent(admin);
  for (const quantity of [
    undefined,
    null,
    0,
    -1,
    1.5,
    "2",
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    await book(id, quantity).expect(400);
  }
  await book(id, 6).expect(409);
  expect(await eventAt(id)).toMatchObject({
    availableSeats: 5,
    reservedSeats: 0,
  });
  expect(
    await fixture.connection
      .collection("bookings")
      .countDocuments({ event: new Types.ObjectId(id) }),
  ).toBe(0);
});

it("rejects started, archived, missing, and malformed event IDs", async () => {
  const startedId = await fixture.addEvent(admin, {
    startsAt: new Date().toISOString(),
  });
  await book(startedId, 1).expect(409);
  expect(await eventAt(startedId)).toMatchObject({ availableSeats: 5 });
  const archivedId = await fixture.addEvent(admin);
  await fixture.api
    .delete(`/api/events/${archivedId}`)
    .auth(admin, bearer)
    .expect(204);
  await book(archivedId, 1).expect(404);
  await book(new Types.ObjectId().toString(), 1).expect(404);
  await book("invalid", 1).expect(400);
});

it("prevents simultaneous requests from overselling the available tickets", async () => {
  const id = await fixture.addEvent(admin, { availableSeats: 3 });
  const results = await Promise.all(
    Array.from({ length: 6 }, (_, index) =>
      book(id, 2, index % 2 ? owner : other),
    ),
  );
  expect(results.map(({ status }) => status).sort()).toEqual([
    201, 409, 409, 409, 409, 409,
  ]);
  expect(await eventAt(id)).toMatchObject({
    availableSeats: 1,
    reservedSeats: 2,
  });
  expect(
    await fixture.connection
      .collection("bookings")
      .countDocuments({ event: new Types.ObjectId(id) }),
  ).toBe(1);
}, 20_000);

it("rolls back inventory when the booking write fails", async () => {
  const id = await fixture.addEvent(admin);
  jest
    .spyOn(fixture.connection.collection("bookings"), "insertOne")
    .mockRejectedValueOnce(new Error("simulated failed booking insert"));
  const response = await book(id, 2).expect(500);
  expect(response.body.error.code).toBe("INTERNAL_ERROR");
  expect(await eventAt(id)).toMatchObject({
    availableSeats: 5,
    reservedSeats: 0,
  });
  expect(
    await fixture.connection
      .collection("bookings")
      .countDocuments({ event: new Types.ObjectId(id) }),
  ).toBe(0);
});

it("cancels only once, restores seats, and leaves both statuses visible in history", async () => {
  const id = await fixture.addEvent(admin);
  const bookingId = await bookTwo(id);
  const remaining = await bookTwo(id);
  await cancel(bookingId, other).expect(404);
  expect(await eventAt(id)).toMatchObject({
    availableSeats: 1,
    reservedSeats: 4,
  });
  const cancelled = await cancel(bookingId).expect(200);
  expect(cancelled.body.booking).toMatchObject({
    id: bookingId,
    status: "cancelled",
    cancelledAt: expect.any(String),
    canCancel: false,
  });
  await cancel(bookingId).expect(409);
  expect(await eventAt(id)).toMatchObject({
    availableSeats: 3,
    reservedSeats: 2,
  });
  const mine = await fixture.api
    .get("/api/bookings/me")
    .auth(owner, bearer)
    .expect(200);
  expect(mine.body.bookings).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: bookingId,
        status: "cancelled",
        canCancel: false,
      }),
      expect.objectContaining({
        id: remaining,
        status: "confirmed",
        canCancel: true,
      }),
    ]),
  );
});

it("rejects cancellations after an event starts and preserves its inventory and confirmed status", async () => {
  const id = await fixture.addEvent(admin);
  const bookingId = await bookTwo(id);
  await fixture.api
    .put(`/api/events/${id}`)
    .auth(admin, bearer)
    .send({ startsAt: dateIn(-1) })
    .expect(200);
  await cancel(bookingId).expect(409);
  expect(await eventAt(id)).toMatchObject({
    availableSeats: 3,
    reservedSeats: 2,
  });
  const mine = await fixture.api
    .get("/api/bookings/me")
    .auth(owner, bearer)
    .expect(200);
  expect(mine.body.bookings).toContainEqual(
    expect.objectContaining({
      id: bookingId,
      status: "confirmed",
      canCancel: false,
    }),
  );
  await cancel("invalid").expect(400);
  await cancel(new Types.ObjectId().toString()).expect(404);
});

it("preserves the event and allows eligible cancellation after archiving", async () => {
  const id = await fixture.addEvent(admin);
  const bookingId = await bookTwo(id);
  await fixture.api.delete(`/api/events/${id}`).auth(admin, bearer).expect(204);
  const mine = await fixture.api
    .get("/api/bookings/me")
    .auth(owner, bearer)
    .expect(200);
  expect(mine.body.bookings).toContainEqual(
    expect.objectContaining({
      id: bookingId,
      event: expect.objectContaining({
        id,
        name: expect.any(String),
        archived: true,
      }),
      canCancel: true,
    }),
  );
  await cancel(bookingId).expect(200);
  expect(await eventAt(id)).toMatchObject({
    availableSeats: 5,
    reservedSeats: 0,
  });
});

it("restores seats only once when cancellation requests run simultaneously", async () => {
  const id = await fixture.addEvent(admin);
  const bookingId = await bookTwo(id);
  const responses = await Promise.all([cancel(bookingId), cancel(bookingId)]);
  expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(await eventAt(id)).toMatchObject({
    availableSeats: 5,
    reservedSeats: 0,
  });
}, 20_000);

it("rolls back cancellation status when restoring inventory fails", async () => {
  const id = await fixture.addEvent(admin);
  const bookingId = await bookTwo(id);
  jest
    .spyOn(fixture.connection.collection("events"), "updateOne")
    .mockRejectedValueOnce(new Error("simulated failed inventory write"));
  await cancel(bookingId).expect(500);
  expect(await eventAt(id)).toMatchObject({
    availableSeats: 3,
    reservedSeats: 2,
  });
  const saved = await fixture.connection
    .collection("bookings")
    .findOne({ _id: new Types.ObjectId(bookingId) });
  expect(saved).toMatchObject({ status: "confirmed", cancelledAt: null });
  await cancel(bookingId).expect(200);
});
