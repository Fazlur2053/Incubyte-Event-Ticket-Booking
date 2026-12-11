export interface User {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
}

export interface Session {
  user: User;
  token: string;
}

export interface TicketEvent {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: number;
  availableSeats: number;
}

export interface EventList {
  events: TicketEvent[];
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  event: (TicketEvent & { archived: boolean }) | null;
  tickets: number;
  ticketPrice: number;
  totalPrice: number;
  bookedAt: string;
  status: "confirmed" | "cancelled";
  cancelledAt: string | null;
  canCancel: boolean;
}
