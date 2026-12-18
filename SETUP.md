# Setup

The site is a React (Vite) app with one Vercel serverless function (`api/rpc.js`). Sessions, bookings and certificates are stored in Upstash Redis.

## 1. Connect storage (one time)

1. Open the project in the Vercel dashboard.
2. Go to **Storage › Create Database**, choose **Upstash for Redis** (the free plan is enough) and connect it to this project.
   Vercel adds the connection settings (`KV_REST_API_URL` / `KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`) for you.

## 2. Set the trainer password

In **Settings › Environment Variables**, add `ADMIN_PASSWORD` with a password of your choice. There is no default: trainer sign-in fails until it is set.

## 3. Redeploy

Go to **Deployments**, open the latest one and choose **Redeploy**, so the new settings take effect.

The first time the page loads, it creates a starter schedule for the next 45 days (weekdays). Trainers can add, close or delete sessions from the admin area.

## Trainers

Open the site with `?admin=1` at the end of the address (for example `https://your-site.vercel.app/?admin=1`) and enter the trainer password. From there you can mark attendance, issue certificates, set the Academy link and manage sessions.

## Local development

```
npm install -g vercel
vercel link
vercel env pull .env.local
vercel dev
```

`vercel dev` runs both the React app and the `/api/rpc` function. `npm run dev` runs only the front end, which then shows "Storage not connected".
