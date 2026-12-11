import express from "express";
import type { Connection } from "mongoose";
import { authRoutes } from "./auth/auth.routes";
import { getUserModel } from "./auth/user.model";
import { getBookingModel } from "./bookings/booking.model";
import { bookingRoutes, eventBookingRoutes } from "./bookings/booking.routes";
import { bookingService } from "./bookings/booking.service";
import { getEventModel } from "./events/event.model";
import { eventRoutes } from "./events/event.routes";
import { authenticate } from "./middleware/authorization";
import { errorHandler, notFound } from "./middleware/http";

export interface AppDependencies {
  connection: Connection;
  jwtSecret: string;
}

export function createApp({ connection, jwtSecret }: AppDependencies) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json());
  const users = getUserModel(connection);
  const events = getEventModel(connection);
  const bookings = bookingService(getBookingModel(connection), events);
  const auth = authenticate(users, jwtSecret);
  app.use("/api/auth", authRoutes(users, jwtSecret));
  app.use(
    "/api/events",
    auth,
    eventRoutes(events),
    eventBookingRoutes(bookings),
  );
  app.use("/api/bookings", auth, bookingRoutes(bookings));
  app.use(() => {
    throw notFound("Route not found.");
  });
  app.use(errorHandler);
  return app;
}
