import { Types } from "mongoose";
import { apiFixture, dateIn } from "./support/api";

let fixture: Awaited<ReturnType<typeof apiFixture>>;
let admin: string;
let user: string;
const bearer = { type: "bearer" } as const;

beforeAll(async () => {
  fixture = await apiFixture();
  admin = await fixture.account("admin");
  user = await fixture.account();
}, 30_000);
afterAll(async () => fixture?.close());

it("protects list and search and requires an admin for every mutation", async () => {
  const { api } = fixture;
  const id = new Types.ObjectId().toString();
  await api.get("/api/events").expect(401);
  await api.get("/api/events/search?q=anything").expect(401);
  await api.post("/api/events").send(fixture.eventInput()).expect(401);
  await api
    .post("/api/events")
    .auth(user, bearer)
    .send(fixture.eventInput())
    .expect(403);
  await api
    .put(`/api/events/${id}`)
    .auth(user, bearer)
    .send({ name: "Changed" })
    .expect(403);
  await api.delete(`/api/events/${id}`).auth(user, bearer).expect(403);
  await api
    .post(`/api/events/${id}/add-seats`)
    .auth(user, bearer)
    .send({ seats: 1 })
    .expect(403);
});

it("returns persisted event fields and lists only upcoming active events", async () => {
  const { api } = fixture;
  const input = fixture.eventInput();
  const created = await api
    .post("/api/events")
    .auth(admin, bearer)
    .send(input)
    .expect(201);
  expect(created.body.event).toEqual({ id: expect.any(String), ...input });
  const pastId = await fixture.addEvent(admin, { startsAt: dateIn(-1) });
  const archivedId = await fixture.addEvent(admin);
  await api.delete(`/api/events/${archivedId}`).auth(admin, bearer).expect(204);
  const listed = await api.get("/api/events").auth(user, bearer).expect(200);
  const ids = listed.body.events.map((event: { id: string }) => event.id);
  expect(ids).toContain(created.body.event.id);
  expect(ids).not.toContain(pastId);
  expect(ids).not.toContain(archivedId);
});

it("rejects duplicate codes on create and update without altering the record", async () => {
  const { api } = fixture;
  const input = fixture.eventInput();
  await api.post("/api/events").auth(admin, bearer).send(input).expect(201);
  const duplicate = await api
    .post("/api/events")
    .auth(admin, bearer)
    .send({ ...input, code: input.code.toLowerCase() })
    .expect(409);
  expect(duplicate.body.error.message).toMatch(/code/i);
  const untouched = await fixture.addEvent(admin);
  await api
    .put(`/api/events/${untouched}`)
    .auth(admin, bearer)
    .send({ code: input.code, name: "Changed" })
    .expect(409);
  const stored = await fixture.connection
    .collection("events")
    .findOne({ _id: new Types.ObjectId(untouched) });
  expect(stored?.name).not.toBe("Changed");
});

it("updates event details and increases seats exactly by the requested amount", async () => {
  const { api } = fixture;
  const id = await fixture.addEvent(admin);
  const updated = await api
    .put(`/api/events/${id}`)
    .auth(admin, bearer)
    .send({
      name: "Updated",
      ticketPrice: 19.99,
      startsAt: "2099-06-10T08:00:00+05:30",
    })
    .expect(200);
  expect(updated.body.event).toMatchObject({
    id,
    name: "Updated",
    ticketPrice: 19.99,
    startsAt: "2099-06-10T02:30:00.000Z",
  });
  const increased = await api
    .post(`/api/events/${id}/add-seats`)
    .auth(admin, bearer)
    .send({ seats: 50 })
    .expect(200);
  expect(increased.body.event.availableSeats).toBe(55);
  await api
    .post(`/api/events/${id}/add-seats`)
    .auth(admin, bearer)
    .send({ seats: 0 })
    .expect(400);
  const stored = await fixture.connection
    .collection("events")
    .findOne({ _id: new Types.ObjectId(id) });
  expect(stored?.availableSeats).toBe(55);
});

it("rejects event codes that exceed 40 characters after normalization", async () => {
  const { api } = fixture;
  const code = "ß".repeat(40);
  const rejected = await api
    .post("/api/events")
    .auth(admin, bearer)
    .send(fixture.eventInput({ code }))
    .expect(400);
  expect(rejected.body.error).toMatchObject({
    code: "INVALID_INPUT",
    message: expect.stringContaining("40"),
  });

  const id = await fixture.addEvent(admin);
  await api
    .put(`/api/events/${id}`)
    .auth(admin, bearer)
    .send({ code })
    .expect(400);
  const unchanged = await fixture.connection.collection("events").findOne({
    _id: new Types.ObjectId(id),
  });
  expect(unchanged?.code).toMatch(new RegExp(`^${fixture.prefix}-`));
});

it.each([
  { name: "" },
  { venue: "" },
  { category: "" },
  { code: "" },
  { startsAt: "2035-02-30T12:00:00Z" },
  { startsAt: "2035-07-01T12:00:00" },
  { ticketPrice: -1 },
  { ticketPrice: 1.001 },
  { availableSeats: 1.5 },
  { availableSeats: "2" },
])("rejects invalid event fields", async (changes) => {
  await fixture.api
    .post("/api/events")
    .auth(admin, bearer)
    .send(fixture.eventInput(changes))
    .expect(400);
});

it("distinguishes invalid, missing, and archived events", async () => {
  const { api } = fixture;
  await api
    .put("/api/events/invalid")
    .auth(admin, bearer)
    .send({ name: "Updated" })
    .expect(400);
  await api
    .delete(`/api/events/${new Types.ObjectId()}`)
    .auth(admin, bearer)
    .expect(404);
  const id = await fixture.addEvent(admin);
  await api.delete(`/api/events/${id}`).auth(admin, bearer).expect(204);
  await api.delete(`/api/events/${id}`).auth(admin, bearer).expect(404);
  await api
    .put(`/api/events/${id}`)
    .auth(admin, bearer)
    .send({ name: "Updated" })
    .expect(404);
  await api
    .post(`/api/events/${id}/add-seats`)
    .auth(admin, bearer)
    .send({ seats: 2 })
    .expect(404);
});

it("combines name, venue, category, inclusive dates, and prices in search", async () => {
  const { prefix, addEvent, api } = fixture;
  const startsAt = dateIn(4);
  const name = `${prefix} Gala [Live]`;
  const venue = `${prefix} Hall`;
  const expected = await addEvent(admin, {
    name,
    venue,
    startsAt,
    ticketPrice: 12.34,
  });
  const other = await addEvent(admin, {
    name: `${prefix} Talk`,
    venue,
    startsAt,
    category: "Tech",
    ticketPrice: 2,
  });
  await addEvent(admin, { name, venue, startsAt, ticketPrice: 12.35 });
  await addEvent(admin, {
    name,
    venue,
    startsAt: dateIn(-1),
    ticketPrice: 12.34,
  });

  const search = (query: Record<string, string>) =>
    api.get("/api/events/search").auth(user, bearer).query(query);
  const exact = await search({
    name: "[live]",
    venue,
    category: "music",
    from: startsAt,
    to: startsAt,
    minPrice: "12.34",
    maxPrice: "12.34",
  }).expect(200);
  expect(exact.body.events.map((event: { id: string }) => event.id)).toEqual([
    expected,
  ]);
  const byVenue = await search({ q: venue.toLowerCase() }).expect(200);
  expect(byVenue.body.events.map((event: { id: string }) => event.id)).toEqual(
    expect.arrayContaining([expected, other]),
  );
  const byName = await search({ q: "[live]", venue }).expect(200);
  const ids = byName.body.events.map((event: { id: string }) => event.id);
  expect(ids).toContain(expected);
  expect(ids).not.toContain(other);
});

it("rejects reversed or invalid search ranges and repeated filter values", async () => {
  const search = (query: string) =>
    fixture.api.get(`/api/events/search?${query}`).auth(user, bearer);
  await search("minPrice=10&maxPrice=9").expect(400);
  await search("from=invalid").expect(400);
  await search("category=Music&category=Tech").expect(400);
  await fixture.api
    .get("/api/events/search")
    .auth(user, bearer)
    .query({ from: dateIn(2), to: dateIn(1) })
    .expect(400);
});

it("preserves search filters when the route has a trailing slash", async () => {
  const name = `${fixture.prefix} Trailing Slash`;
  const match = await fixture.addEvent(admin, { name });
  await fixture.addEvent(admin);
  const response = await fixture.api
    .get("/api/events/search/")
    .auth(user, bearer)
    .query({ name })
    .expect(200);
  expect(response.body.events.map((event: { id: string }) => event.id)).toEqual(
    [match],
  );
});
