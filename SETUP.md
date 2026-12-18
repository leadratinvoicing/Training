# Setup

The site is a React (Vite) app with one Vercel serverless function (`api/rpc.js`). Sessions, bookings and certificates are stored in Firebase Cloud Firestore. Only the server touches the database, through the Firebase Admin SDK, so the booking rules and the trainer password stay on the server.

## 1. Create the Firebase database (one time)

1. Go to the Firebase console and create a project (or open an existing one).
2. Open **Build › Firestore Database › Create database**. Choose **production mode** and the location **asia-south1 (Mumbai)**.
3. Open **Firestore › Rules**, paste in the contents of [`firestore.rules`](firestore.rules) and click **Publish**. It blocks all direct browser access; the server is not affected by rules.
   (With the Firebase CLI instead: `firebase deploy --only firestore:rules`.)

## 2. Get the service account key

In the Firebase console, open **Project settings › Service accounts › Generate new private key**. A JSON file downloads. Keep it private: it gives full access to the database.

## 3. Add the settings in Vercel

In the Vercel project, open **Settings › Environment Variables** and add:

| Name | Value |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | the whole contents of the JSON file, pasted as is |
| `ADMIN_PASSWORD` | the trainer password of your choice (there is no default) |

Instead of `FIREBASE_SERVICE_ACCOUNT` you can set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` separately.

## 4. Redeploy

Go to **Deployments**, open the latest one and choose **Redeploy**, so the new settings take effect.

The first time the page loads, it creates a starter schedule for the next 45 days (weekdays). Trainers can add, close or delete sessions from the admin area.

Until the Firebase settings are in place, the page shows a "Storage not connected" banner.

## Trainers

Open `/admin` on the site (for example `https://your-site.vercel.app/admin`; `?admin=1` also works) and enter the trainer password (`ADMIN_PASSWORD`). From there you can mark attendance, issue certificates, set the Academy link and manage sessions.

- The password is checked on the server. The browser keeps only a signed session token, which expires after 12 hours.
- **Sign out** in the top bar ends the session on that device.
- Changing `ADMIN_PASSWORD` in Vercel (and redeploying) signs every trainer out. To sign everyone out without changing the password, set or change the optional `ADMIN_SESSION_SECRET`.

## Local development

```
npm install -g vercel
vercel link
vercel env pull .env.local
vercel dev
```

`vercel dev` runs both the React app and the `/api/rpc` function. `npm run dev` runs only the front end, which then can't load data.

## Data layout (Firestore)

- `sessions/{sessionId}`: training sessions (track, date, time, duration, capacity, trainer, status)
- `bookings/{bookingId}`: bookings, with the browser token of the client who booked
- `certificates/{certificateId}`: issued certificates
- `settings/config`: Academy link; `settings/meta`: write marker that serializes transactions
