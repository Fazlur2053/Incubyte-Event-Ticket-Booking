import { Router } from "express";
import { requireAdmin } from "../middleware/authorization";
import {
  conflict,
  isDuplicateKey,
  notFound,
  withBody,
} from "../middleware/http";
import { objectId } from "../middleware/validation";
import { addedSeats, eventChanges, eventSearch, newEvent } from "./event.input";
import { maxSeats, publicEvent, type EventModel } from "./event.model";

function activeEvent(id: unknown) {
  return { _id: objectId(id, "event"), archivedAt: null };
}

async function handleDuplicate<T>(write: PromiseLike<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (isDuplicateKey(error))
      throw conflict("This event code is already in use.");
    throw error;
  }
}

export function eventRoutes(events: EventModel) {
  const router = Router();
  router.post(
    "/",
    requireAdmin,
    withBody(newEvent, async (input, _request, response) => {
      await events.init();
      const event = await handleDuplicate(events.create(input));
      response.status(201).json({ event: publicEvent(event) });
    }),
  );

  async function list(query: Record<string, unknown>) {
    const found = await events
      .find(eventSearch(query))
      .sort({ startsAt: 1, _id: 1 })
      .lean();
    return { events: found.map(publicEvent) };
  }

  router.get("/", async (_request, response) => {
    response.json(await list({}));
  });
  router.get("/search", async (request, response) => {
    response.json(await list(request.query));
  });

  router.put(
    "/:id",
    requireAdmin,
    withBody(eventChanges, async (changes, request, response) => {
      const active = activeEvent(request.params.id);
      const filter =
        changes.availableSeats === undefined
          ? active
          : {
              ...active,
              reservedSeats: { $lte: maxSeats - changes.availableSeats },
            };
      await events.init();
      const event = await handleDuplicate(
        events
          .findOneAndUpdate(
            filter,
            { $set: changes },
            {
              returnDocument: "after",
              runValidators: true,
            },
          )
          .lean(),
      );
      if (!event) {
        if (await events.exists(active))
          throw conflict(
            "The requested inventory exceeds the event capacity limit.",
          );
        throw notFound("Event not found.");
      }
      response.json({ event: publicEvent(event) });
    }),
  );

  router.delete("/:id", requireAdmin, async (request, response) => {
    const result = await events.updateOne(activeEvent(request.params.id), {
      $set: { archivedAt: new Date() },
    });
    if (!result.matchedCount) throw notFound("Event not found.");
    response.sendStatus(204);
  });

  router.post(
    "/:id/add-seats",
    requireAdmin,
    withBody(addedSeats, async (seats, request, response) => {
      const active = activeEvent(request.params.id);
      const event = await events
        .findOneAndUpdate(
          {
            ...active,
            $expr: {
              $lte: [
                { $add: ["$availableSeats", "$reservedSeats", seats] },
                maxSeats,
              ],
            },
          },
          { $inc: { availableSeats: seats } },
          { returnDocument: "after" },
        )
        .lean();
      if (!event) {
        if (await events.exists(active))
          throw conflict(
            "The requested inventory exceeds the event capacity limit.",
          );
        throw notFound("Event not found.");
      }
      response.json({ event: publicEvent(event) });
    }),
  );
  return router;
}
