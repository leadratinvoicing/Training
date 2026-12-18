# Leadrat Training Booking

Client onboarding and training-slot booking: pick a training, choose seats, track progress, get certified. Trainers manage sessions, attendance and certificates with `?admin=1`.

- **Front end:** React + Vite (`src/`)
- **API:** one Vercel function, `api/rpc.js`, with the booking rules in `api/_lib/core.js`
- **Storage:** Upstash Redis (connected from Vercel › Storage)

## Run locally

```
npm install
vercel dev
```

`npm run build` writes the production site to `dist/`.

## Deploy

Vercel builds it automatically (framework preset **Vite**, build `npm run build`, output `dist`). Before it can take bookings, connect Upstash Redis and set `ADMIN_PASSWORD`. See [SETUP.md](SETUP.md).

## Booking rules (enforced on the server)

- Seats are checked inside a Redis lock, so a seat can never be booked twice.
- Admin Training Part 2 is at least 7 days after Part 1; Part 3 comes after Part 2.
- Missing a session (no-show) blocks rebooking that training for 7 days.
- User Training is always 45 minutes; at most 5 seats per admin booking and 10 per user booking.
- All times are IST (Asia/Kolkata).
