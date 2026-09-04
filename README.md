# Kartdeals Next.js

Next.js rebuild of Kartdeals — same UI, PostgreSQL, search, Razorpay + COD.

## Folder

This app lives in **`C:\Users\dell\Desktop\kartdeals`**.

## Setup (local)

```bash
cd C:\Users\dell\Desktop\kartdeals
docker compose up -d
npm install
npm run db:push
npm run db:seed
npm run dev
```

- Store: http://localhost:3002 (or 3000 if free)
- Admin: http://localhost:3002/admin (default `admin` / `kartdeals@123` unless env changed)
- Postgres: Docker container `kartdeals-postgres` on **localhost:5435** (separate from xellbuy on 5433)

## VPS deploy (Ubuntu)

1. Install Node 18+, PostgreSQL, Nginx, pm2
2. Clone/copy this folder to server
3. Set `.env` (see `.env.example`)
4. `npm install && npm run db:push && npm run db:seed && npm run build`
5. `pm2 start npm --name kartdeals -- start`
6. Nginx reverse proxy → port 3000 + SSL

## Env vars

- `DATABASE_URL` — PostgreSQL connection
- `SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`
- `EMAIL_ENABLED=true` — required for login OTP + order emails to actually send
- `EMAIL_USER` — Gmail address used as From
- `EMAIL_APP_PASSWORD` — Gmail App Password (not your normal password)
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID` — online pay (optional)

### Login OTP email

Login sends a 6-digit OTP **only after** password verification. If `EMAIL_ENABLED` is not `true` (or credentials are missing), production returns an error; local/dev logs the OTP in the server console and shows a warning toast instead of pretending the mail was sent.

## Features

- Same CSS/UI as original store
- Product search (`/shop?q=...`)
- COD + Razorpay checkout
- Customer accounts + admin panel
- PostgreSQL instead of JSON files
