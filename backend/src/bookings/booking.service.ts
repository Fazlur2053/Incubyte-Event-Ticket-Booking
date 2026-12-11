import type { Types } from "mongoose";
import type { EventModel } from "../events/event.model";
import { conflict, notFound } from "../middleware/http";
import { publicBooking, type BookingModel } from "./booking.model";

const beforeStart = { $gt: ["$startsAt", "$$NOW"] };

export function bookingService(bookings: BookingModel, events: EventModel) {
  async function book(eventId: string, user: Types.ObjectId, tickets: number) {
    await bookings.init();
    return bookings.db.transaction(async (session) => {
      const now = new Date();
      const active = { _id: eventId, archivedAt: null };
      const event = await events
        .findOneAndUpdate(
          {
            ...active,
            $expr: beforeStart,
            availableSeats: { $gte: tickets },
          },
          { $inc: { availableSeats: -tickets, reservedSeats: tickets } },
          {
            returnDocument: "after",
            session,
          },
        )
        .lean();
      if (!event) {
        const existing = await events
          .findOne(active)
          .select("startsAt")
          .session(session)
          .lean();
        if (!existing) throw notFound("Event not found.");
        if (existing.startsAt <= new Date())
          throw conflict("This event has already started.");
        throw conflict("There are not enough available seats.");
      }

      const [booking] = await bookings.create(
        [
          {
            user,
            event: event._id,
            tickets,
            ticketPriceMinor: event.ticketPriceMinor,
            totalPriceMinor: event.ticketPriceMinor * tickets,
            bookedAt: now,
          },
        ],
        { session },
      );
      return publicBooking(booking, event, now);
    });
  }

  async function mine(user: Types.ObjectId) {
    const found = await bookings
      .find({ user })
      .sort({ bookedAt: -1, _id: -1 })
      .lean();
    if (!found.length) return [];
    const related = await events
      .find({ _id: { $in: found.map(({ event }) => event) } })
      .lean();
    const byId = new Map(related.map((event) => [event._id.toString(), event]));
    const now = new Date();
    return found.map((booking) =>
      publicBooking(booking, byId.get(booking.event.toString()), now),
    );
  }

  async function cancel(bookingId: string, user: Types.ObjectId) {
    return bookings.db.transaction(async (session) => {
      const now = new Date();
      const owned = { _id: bookingId, user };
      const booking = await bookings
        .findOneAndUpdate(
          { ...owned, status: "confirmed" },
          { $set: { status: "cancelled", cancelledAt: now } },
          { returnDocument: "after", session, runValidators: true },
        )
        .lean();
      if (!booking) {
        if (await bookings.exists(owned).session(session))
          throw conflict("This booking has already been cancelled.");
        throw notFound("Booking not found.");
      }

      const restored = await events.updateOne(
        {
          _id: booking.event,
          $expr: beforeStart,
          reservedSeats: { $gte: booking.tickets },
        },
        {
          $inc: {
            availableSeats: booking.tickets,
            reservedSeats: -booking.tickets,
          },
        },
        { session },
      );
      const event = await events
        .findById(booking.event)
        .session(session)
        .lean();
      if (!event) throw notFound("Event not found.");
      if (!restored.matchedCount) {
        if (event.startsAt <= new Date())
          throw conflict("This event has already started.");
        throw conflict("Seats could not be restored.");
      }
      return publicBooking(booking, event, now);
    });
  }

  return { book, mine, cancel };
}
