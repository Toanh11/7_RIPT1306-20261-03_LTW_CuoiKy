# TNA_LTW_CuoiKy

## Backend

The Express API is in `server/` and uses MongoDB through Mongoose. Copy
`server/.env.example` to `server/.env`, set `MONGO_URL`, and set distinct,
private `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET` values, then run:

```powershell
cd server
npm install
npm start
```

Controllers handle HTTP, services contain account, token, OTP/password-reset,
and booking workflows, and repositories own MongoDB queries and transactions.

To preserve an existing database while moving to the schema in the data model,
back it up, then run `npm run migrate:schema` before starting the updated API.
The migration is idempotent and keeps legacy fields; it adds the normalized
showtime, seat, and ticket records. Legacy ticket prices are distributed from
the recorded booking total because the old schema did not store per-seat prices
or voucher discounts. The migration logs records that need manual review. Old
refresh sessions are retained in their legacy collection but users must sign
in again.

Booking, cancellation, and refresh-token rotation use MongoDB transactions.
MongoDB Atlas supports this; a local MongoDB server must be initialized as a
replica set (for example, start `mongod` with `--replSet rs0`, then run
`rs.initiate()` once in `mongosh`).

Seed development accounts and sample catalog data by setting the six
`SEED_*` values in `server/.env`, then running `npm run seed`. The script is
idempotent; it creates sample users, movies, rooms, future showtimes, and combos.

### API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`,
  `POST /api/auth/verify-email`, `POST /api/auth/resend-otp`,
  `POST /api/auth/refresh`, `POST /api/auth/logout`,
  `POST /api/auth/forgot-password`, `POST /api/auth/verify-reset-otp`,
  `POST /api/auth/reset-password`
- `GET /api/movies`, `GET /api/movies/:id`; admin-only `POST`, `PUT`, `DELETE`
- `GET /api/rooms`, `GET /api/rooms/:id`; admin-only `POST`, `PUT`, `DELETE`
- `GET /api/showtimes`, `GET /api/showtimes/:id`,
  `GET /api/showtimes/:id/seats`; admin-only `POST`, `PUT`, `DELETE`
- `POST /api/bookings`, `GET /api/bookings/my-tickets`,
  `DELETE /api/bookings/my-tickets/:id`
- `GET /api/combos`; admin-only `POST`, `PUT`, `DELETE`
- Voucher management at `/api/vouchers`; authenticated validation at
  `POST /api/vouchers/validate` (`/api/coupons` remains an alias)

Room management endpoints, including reads, are admin-only. Room payloads use
`name`, `rows`, `seatsPerRow`, optional one-based `vipRows`, and `isActive`.
Movie genres are arrays and statuses are `nowShowing`, `comingSoon`, or `ended`.
Create/update movie requests may send the schema's `genre` field or the API
contract's `genres` field; the controller normalizes both to `genre`. The movie
list supports `search`, comma-separated or repeated `genre` values,
`status`, `date=YYYY-MM-DD` (release date in the Vietnam timezone), `page`, and
`limit`. Email OTP delivery is enabled with `EMAIL_VERIFICATION_ENABLED=true`
and SMTP settings; OTPs expire after six minutes and resend requests are throttled.
Use `{"email":"user@example.com","otp":"123456"}` for email and password-reset
OTP verification; reset a password with `{"email":"user@example.com","newPassword":"..."}`.
Create a showtime with `movieId`, `roomId`, `startTime`, `priceNormal`, and
`priceVip`; `endTime` is calculated from the movie duration. A booking body has
`showtimeId`, `seats` (for example `["A1","A2"]`), and optional `voucherCode`
and `combos` (`[{ "comboId": "...", "quantity": 1 }]`). Prices and discounts
are calculated by the server, and seat reservation, ticket creation, and
voucher usage run in a MongoDB transaction.

Login returns an `accessToken`; the refresh token is stored in an HttpOnly
cookie scoped to `/api/auth`. Use the access token in
`Authorization: Bearer <accessToken>`. To refresh, send the expired access
token in that same header to `POST /api/auth/refresh`; the browser sends the
refresh cookie automatically and receives its rotated replacement. A still-valid
access token is rejected with HTTP 409. Each access token is bound to its
refresh session; issuing a replacement or logging out invalidates the previous
access token immediately. Hashed refresh tokens and their expiry/revocation
state are stored in MongoDB. After deploying session-bound access tokens,
sign in again to replace tokens issued by older versions. Protected endpoints
require `Authorization: Bearer <token>`. In production, set `CLIENT_ORIGIN` to
the exact frontend origin; the refresh cookie uses `SameSite=None; Secure` to
support a separately hosted frontend and API. Movie, room, and
ticket lists return their collection (`movies`, `rooms`, or `tickets`) and
pagination metadata. Catalog `DELETE` operations deactivate records instead
of removing records referenced by existing tickets. A cancellation ID may be
a booking ID or one of its ticket IDs. Tickets can be cancelled
until the configured number of hours before showtime (2 hours by default).
Cancelled tickets are excluded from the reserved-seat lookup, so their seats
become available again. Voucher validation is server-side; the booking endpoint
revalidates it against the server-calculated order total.

### First deployment

1. Create a MongoDB Atlas database and allow the Railway service to connect.
   Store its connection string in Railway as `MONGO_URL`; also set distinct,
   random `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET` values,
   `CLIENT_ORIGIN` to the deployed Vercel URL, and token expiry variables.
2. Deploy `server/` to Railway with `npm start`. Railway provides `PORT`.
3. Deploy `client/` to Vercel and configure its API base URL to the Railway
   service URL. Do not put database credentials or token secrets in Vercel.
4. Configure the seed account variables only when running `npm run seed`
   against the intended database. Never reuse sample/development passwords in
   production.
