import { Router } from "express";
import { maxSeats } from "../events/event.model";
import { principal } from "../middleware/authorization";
import { objectFields, withBody } from "../middleware/http";
import { integerField, objectId } from "../middleware/validation";
import type { bookingService } from "./booking.service";

type Bookings = ReturnType<typeof bookingService>;

export function eventBookingRoutes(bookings: Bookings) {
  const router = Router();
  router.post(
    "/:id/book",
    withBody(
      (body) =>
        integerField(objectFields(body).tickets, "Tickets", 1, maxSeats),
      async (tickets, request, response) => {
        const eventId = objectId(request.params.id, "event");
        const booking = await bookings.book(
          eventId,
          principal(response).id,
          tickets,
        );
        response.status(201).json({ booking });
      },
    ),
  );
  return router;
}

export function bookingRoutes(bookings: Bookings) {
  const router = Router();
  router.get("/me", async (_request, response) => {
    response.json({ bookings: await bookings.mine(principal(response).id) });
  });
  router.post("/:id/cancel", async (request, response) => {
    const id = objectId(request.params.id, "booking");
    const booking = await bookings.cancel(id, principal(response).id);
    response.json({ booking });
  });
  return router;
}
