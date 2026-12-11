import {
  Schema,
  type Connection,
  type InferSchemaType,
  type Model,
  type Types,
} from "mongoose";
import {
  maxPriceMinor,
  maxSeats,
  publicEvent,
  type EventRecord,
} from "../events/event.model";

const statuses = ["confirmed", "cancelled"] as const;
const integer = {
  validator: Number.isSafeInteger,
  message: "Expected a whole number.",
};
const bookingSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  event: { type: Schema.Types.ObjectId, ref: "Event", required: true },
  tickets: {
    type: Number,
    required: true,
    min: 1,
    max: maxSeats,
    validate: integer,
  },
  ticketPriceMinor: {
    type: Number,
    required: true,
    min: 0,
    max: maxPriceMinor,
    validate: integer,
  },
  totalPriceMinor: {
    type: Number,
    required: true,
    min: 0,
    max: maxPriceMinor * maxSeats,
    validate: integer,
  },
  bookedAt: { type: Date, required: true },
  status: {
    type: String,
    enum: statuses,
    default: "confirmed",
    required: true,
  },
  cancelledAt: { type: Date, default: null },
});
bookingSchema.index({ user: 1, bookedAt: -1, _id: -1 });

export type BookingRecord = InferSchemaType<typeof bookingSchema>;
export type BookingModel = Model<BookingRecord>;

export function getBookingModel(connection: Connection): BookingModel {
  return (
    (connection.models.Booking as BookingModel | undefined) ??
    connection.model("Booking", bookingSchema)
  );
}

export function publicBooking(
  booking: BookingRecord & { _id: Types.ObjectId },
  event: (EventRecord & { _id: Types.ObjectId }) | null | undefined,
  now: Date,
) {
  return {
    id: booking._id.toString(),
    userId: booking.user.toString(),
    eventId: booking.event.toString(),
    event: event
      ? { ...publicEvent(event), archived: Boolean(event.archivedAt) }
      : null,
    tickets: booking.tickets,
    ticketPrice: booking.ticketPriceMinor / 100,
    totalPrice: booking.totalPriceMinor / 100,
    bookedAt: booking.bookedAt,
    status: booking.status,
    cancelledAt: booking.cancelledAt,
    canCancel:
      booking.status === "confirmed" && Boolean(event && event.startsAt > now),
  };
}
