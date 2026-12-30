# Setup

The site is a React (Vite) app with one Vercel serverless function (`api/rpc.js`). Sessions, bookings and certificates are stored in Firebase Cloud Firestore. Only the server touches the database, through the Firebase Admin SDK, so the booking rules and the trainer password stay on the server.

## 1. Create the Firebase database (one time)

1. Go to the Firebase console and create a project (or open an existing one).
2. Open **Build › Firestore Database › Create database**. Choose **production mode** and the location **asia-south1 (Mumbai)**.
3. Open **Firestore › Rules**, paste in the contents of [`firestore.rules`](firestore.rules) and click **Publish**. It blocks all direct browser access; the server is not affected by rules.
   (With the Firebase CLI instead: `firebase deploy --only firestore:rules`.)

## 1b. Turn on file storage for training documents (one time)

Trainers upload training documents (PDF, Word, PowerPoint and so on, up to 20 MB) from the admin dashboard. The files are kept in Firebase Storage.

1. In the Firebase console, open **Build › Storage › Get started**. Choose the location **asia-south1**. Firebase may ask you to switch the project to the pay-as-you-go **Blaze** plan first; it has a free monthly allowance.
2. Open **Storage › Rules** and set them to block all direct browser access (the server is not affected by rules):
   ```
   rules_version = '2';
   service firebase.storage { match /b/{bucket}/o { match /{allPaths=**} { allow read, write: if false; } } }
   ```
3. Note the bucket name shown at the top of the Storage page (for example `your-project.firebasestorage.app`). If it is not `<project-id>.firebasestorage.app`, add it in Vercel as `FIREBASE_STORAGE_BUCKET` (step 3).

Clients never get a permanent file address: each time they open a document, the server gives them a download link that works for 15 minutes.

## 2. Get the service account key

In the Firebase console, open **Project settings › Service accounts › Generate new private key**. A JSON file downloads. Keep it private: it gives full access to the database.

## 3. Add the settings in Vercel

In the Vercel project, open **Settings › Environment Variables** and add:

| Name | Value |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | the whole contents of the JSON file, pasted as is |
| `ADMIN_PASSWORD` | the trainer password of your choice (there is no default) |
| `FIREBASE_STORAGE_BUCKET` | optional: the Storage bucket name, only if it is not `<project-id>.firebasestorage.app` |

Instead of `FIREBASE_SERVICE_ACCOUNT` you can set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` separately.

## 4. Redeploy

Go to **Deployments**, open the latest one and choose **Redeploy**, so the new settings take effect.

The first time the page loads, it creates a starter schedule for the next 45 days (weekdays). Trainers can add, close or delete sessions from the admin area.

Until the Firebase settings are in place, the page shows a "Storage not connected" banner.

## Pages

| Address | What it shows |
| --- | --- |
| `/` | Trainer sign-in first, with **Continue for Booking** for clients. A trainer who is already signed in goes straight to `/admin`. |
| `/book/start` | Clients enter their Leadrat subdomain (`yourcompany`.leadrat.com), email and mobile number (with country code, checked against that country's mobile-number rules). Required before `/book`. |
| `/book` | The client booking page (no password needed) |
| `/admin/login` | Trainer sign-in (same page as `/`) |
| `/admin` | Trainer admin. Opens only with a valid trainer session, otherwise it sends you to sign in. |
| anything else | A 404 "Page not found" page |

Old links with `?admin=1` still go to `/admin`.

## Trainers

Open the site and sign in with the trainer password (`ADMIN_PASSWORD`). From `/admin` you can mark attendance, issue certificates, set the Academy link and manage sessions. **Sign out** ends the session on that device.

How sign-in is protected:
- The browser never stores the password, only a signed session token that expires after 12 hours. Changing `ADMIN_PASSWORD` in Vercel signs every trainer out.
- After 5 wrong passwords within 15 minutes, that IP address is locked out for 15 minutes ("Too many attempts, try again in N minutes"). Failed attempts are kept in the Firestore collection `loginAttempts` (IP addresses are stored hashed). A successful sign-in clears them.
- Every trainer action is checked on the server against the session token.

## Leadrat team accounts, roles and permissions

- Team members sign up at `/team/signup`. They give a first and last name, a `@leadrat.com` work email (the domain is fixed), a mobile number and a password. The mobile number is checked against each country's numbering plan, plus India's TRAI rule (10 digits, starting with 6–9).
- New accounts are approved as soon as they sign up and can sign in right away, but have no role yet: they see only "My account" until a role is assigned. Someone with the **Manage users** permission assigns a role under **Team & roles** on `/admin` ("Approved, waiting for a role"). The master password (`ADMIN_PASSWORD`) signs in as the built-in **Super Admin**; use it to assign the first roles.
- Roles: Super Admin (everything, built in), Trainer, Content Editor and Viewer. You can add custom roles and tick their permissions: View dashboard, Manage sessions, Manage bookings, Manage certificates, Manage content, Manage users. Only a Super Admin can grant **Manage users** or the Super Admin role.
- The server checks every action against the person's current role. Disabling, removing or changing a role takes effect at once. **Reset password** shows a one-time temporary password; members change it under **My account**.
- Accounts are stored in the Firestore collection `staff`, with passwords hashed using scrypt. Roles are stored in `settings/config`. Team sign-ins share the 5-tries lockout; sign-ups are limited to 5 an hour per network.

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
- `loginAttempts/{hashed IP}`: failed trainer sign-ins, for the lockout
- `documents/{documentId}`: training documents and links (title, Admin/User/both, file name and size or link). The files themselves are in Firebase Storage under `training-docs/`.
