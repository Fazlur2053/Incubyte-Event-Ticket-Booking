import {
  Schema,
  type Connection,
  type InferSchemaType,
  type Model,
  type Types,
} from "mongoose";

export const maxEventCodeLength = 40;
export const maxSeats = 1_000_000;
export const maxPriceMinor = 1_000_000_000;
const integer = {
  validator: Number.isSafeInteger,
  message: "Expected a whole number.",
};

const eventSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      maxlength: maxEventCodeLength,
    },
    name: { type: String, required: true, maxlength: 120 },
    venue: { type: String, required: true, maxlength: 120 },
    category: { type: String, required: true, maxlength: 120 },
    startsAt: { type: Date, required: true },
    ticketPriceMinor: {
      type: Number,
      required: true,
      min: 0,
      max: maxPriceMinor,
      validate: integer,
    },
    availableSeats: {
      type: Number,
      required: true,
      min: 0,
      max: maxSeats,
      validate: integer,
    },
    reservedSeats: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      max: maxSeats,
      validate: integer,
    },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
eventSchema.index({ archivedAt: 1, startsAt: 1 });

export type EventRecord = InferSchemaType<typeof eventSchema>;
export type EventModel = Model<EventRecord>;

export function getEventModel(connection: Connection): EventModel {
  return (
    (connection.models.Event as EventModel | undefined) ??
    connection.model("Event", eventSchema)
  );
}

export function publicEvent(event: EventRecord & { _id: Types.ObjectId }) {
  const {
    _id,
    code,
    name,
    venue,
    category,
    startsAt,
    ticketPriceMinor,
    availableSeats,
  } = event;
  return {
    id: _id.toString(),
    code,
    name,
    venue,
    category,
    startsAt,
    ticketPrice: ticketPriceMinor / 100,
    availableSeats,
  };
}
