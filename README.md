# Leadrat Training Booking

Client onboarding and training-slot booking. The front end is a React (Vite) app that Vercel hosts. Bookings, seats and certificates are stored in a Google Sheet, behind a Google Apps Script API.

## Run locally

```
npm install
npm run dev
```

Then open the address Vite prints. `npm run build` writes the production site to `dist/`.

## Connect the backend

The app calls the Apps Script web app at `VITE_API_URL` (POST, JSON body `{"fn": ..., "args": [...]}`).

- **Vercel:** Project › Settings › Environment Variables › add `VITE_API_URL` = your Apps Script Web app URL (`https://script.google.com/macros/s/.../exec`), then redeploy.
- **Locally:** create `.env.local` with `VITE_API_URL=https://script.google.com/macros/s/.../exec`.

Until it is set, the page shows a "Backend not connected yet" banner.

Vercel settings: framework preset **Vite**, build command `npm run build`, output directory `dist`.

## Apps Script backend

`apps-script/Code.gs` (with `doPost`, the JSON API) and `apps-script/Index.html` (the original page Apps Script can serve itself) live in `apps-script/`. See [SETUP.md](SETUP.md) for setting up the Sheet and deploying the web app. Trainer admin: open the site with `?admin=1`.
