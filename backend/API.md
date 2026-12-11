# Backend API

Start the backend with `npm run dev:backend`. Requests with a body use JSON. Protected routes require `Authorization: Bearer <token>`. Login and registration return a one-hour token and the public user profile `{ id, name, email, role }`. Registration always creates a regular user. Admin access comes from the stored role.

| Method and path                  | Access        | Request                     | Success                    |
| -------------------------------- | ------------- | --------------------------- | -------------------------- |
| `POST /api/auth/register`        | Public        | `{ name, email, password }` | 201 with `{ user, token }` |
| `POST /api/auth/login`           | Public        | `{ email, password }`       | 200 with `{ user, token }` |
| `POST /api/events`               | Admin         | Event fields below          | 201 with `{ event }`       |
| `GET /api/events`                | Signed in     | None                        | 200 with `{ events }`      |
| `GET /api/events/search`         | Signed in     | Query filters below         | 200 with `{ events }`      |
| `PUT /api/events/:id`            | Admin         | One or more event fields    | 200 with `{ event }`       |
| `DELETE /api/events/:id`         | Admin         | None                        | 204                        |
| `POST /api/events/:id/add-seats` | Admin         | `{ "seats": 50 }`           | 200 with `{ event }`       |
| `POST /api/events/:id/book`      | Signed in     | `{ "tickets": 2 }`          | 201 with `{ booking }`     |
| `GET /api/bookings/me`           | Signed in     | None                        | 200 with `{ bookings }`    |
| `POST /api/bookings/:id/cancel`  | Booking owner | None                        | 200 with `{ booking }`     |

Create and update accept `code`, `name`, `venue`, `category`, `startsAt`, `ticketPrice`, and `availableSeats`. The API returns those fields plus `id`. Event codes are normalized to uppercase and remain unique after archiving. Send `startsAt` as an ISO timestamp with seconds and an explicit offset, such as `2027-01-10T19:00:00+05:30`. Responses serialize dates in UTC. Upcoming event results include sold-out events and are sorted by start time.

Send prices as numbers in major units with up to two decimal places. MongoDB stores integer minor units. The maximum ticket price is 10,000,000 major units and the maximum total inventory is 1,000,000 seats per event. `availableSeats` is the number of additional tickets that can be sold. An update to that field keeps existing reservations intact.

Search accepts `q` for name or venue, separate `name` and `venue` filters, `category`, inclusive `from` and `to` timestamps, and inclusive `minPrice` and `maxPrice`. Supplied filters combine. Text matching is case-insensitive. Category matching requires the complete category.

Bookings return `id`, `userId`, `eventId`, `event`, `tickets`, `ticketPrice`, `totalPrice`, `bookedAt`, `status`, `cancelledAt`, and `canCancel`. Booking prices are snapshots. The embedded event has current details and an `archived` flag. Archiving removes the event from discovery and prevents new bookings. Existing owners can still cancel before the event starts.

Errors use `{ "error": { "code": "...", "message": "..." } }`. Common responses are 400 for invalid input, 401 for failed authentication, 403 for insufficient role permissions, 404 for a missing resource or a booking unavailable to the current user, 409 for a business conflict, and 500 for unexpected errors.
