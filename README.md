# Leadrat Training Booking

Client onboarding and training-slot booking: pick a training, choose seats, track progress, get certified. Opening the site shows the trainer sign-in first; clients choose **Continue for Booking** (`/book`). Signed-in trainers manage sessions, attendance and certificates at `/admin`. Unknown addresses show a 404 page.

- **Front end:** React + Vite (`src/`)
- **API:** one Vercel function, `api/rpc.js`, with the booking rules in `api/_lib/core.js`
- **Database:** Firebase Cloud Firestore, accessed only from the server (`api/_lib/firestore.js`, Firebase Admin SDK)

## Run locally

```
npm install
vercel dev
```

`npm run build` writes the production site to `dist/`.

## Deploy

Vercel builds it automatically (framework preset **Vite**, build `npm run build`, output `dist`). Before it can take bookings, add `FIREBASE_SERVICE_ACCOUNT` and `ADMIN_PASSWORD` in Vercel. See [SETUP.md](SETUP.md).

## Booking rules (enforced on the server)

- Every booking runs in a Firestore transaction that re-checks the seats, so a seat can never be booked twice.
- Admin Training Part 2 is at least 7 days after Part 1; Part 3 comes after Part 2.
- Missing a session (no-show) blocks rebooking that training for 7 days.
- User Training is always 45 minutes; at most 5 seats per admin booking and 10 per user booking.
- All times are IST (Asia/Kolkata).
