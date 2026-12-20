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
- Tenant rules. A tenant is the client's Leadrat subdomain (`yourcompany`.leadrat.com), entered before booking; bookings made before the subdomain was asked for fall back to the company name:
  - after any booking, nobody from that tenant can book again for 7 days, counted from when the booking was made;
  - a tenant can't have Admin Training and User Training on the same date.
  Trainers can still move a booking with **Reschedule** in the admin dashboard, which ignores these rules. Cancelling a booking also lifts its 7-day pause.
- Every booking needs a valid subdomain, email and mobile number:
  - Mobile numbers follow each country's numbering plan (libphonenumber-js, Google's numbering data; rules in `src/phone.js`): the exact number of digits without the country code (India 10, UAE 9, Singapore 8 …) and the digits a mobile number can start with. India also follows the TRAI/DoT rule that mobile numbers start with 6, 7, 8 or 9. The page blocks anything else as it is typed; the server checks again.
  - Email addresses must have a standard format (RFC 5321/5322 limits), and the server checks that the domain can receive mail (MX record). Common misspellings such as gmial.com get a "Did you mean gmail.com?" hint.
- User Training is always 45 minutes; at most 5 seats per admin booking and 10 per user booking.
- All times are IST (Asia/Kolkata).
