# Virat Palace — Production Deployment Guide (Batch 9C Reference)

> **Architecture:** Vercel (`client/` with first-party `/api/v1` proxy) + Render Starter (`server/`, always-on `$7/mo`) + MongoDB Atlas (`virat_palace`) + Cloudinary + Gmail SMTP + Razorpay (**Test Mode enforced until owner explicitly approves Live Mode**).

---

## 1. Pre-Deployment Security & Secret Checklist

Before pushing to a **private** GitHub repository:

1. **Rotate development credentials exposed during local setup:**
   - Generate a fresh 64+ character `JWT_SECRET` (e.g., `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`).
   - Generate a new **Cloudinary API Secret** in Cloudinary Console → *Settings → API Keys*.
   - Generate a new **Gmail App Password** in Google Account → *Security → App Passwords*.
   - Rotate **Razorpay Test Key Secret** if needed and create a new **Razorpay Test Mode Webhook Secret**.
2. **Verify `.gitignore` excludes all `.env` files:**
   - Confirm `server/.env` and `client/.env` are never staged or committed (`git status --ignored`).
   - Only commit `.env.example` templates.

---

## 2. MongoDB Atlas Preparation (Zero Data Loss)

1. Preserve all existing collections in the `virat_palace` database (do **not** run destructive drops).
2. In **MongoDB Atlas → Network Access**, allow outbound connections from Render (Render Starter outbound IPs or `0.0.0.0/0` protected by strong database user credentials and TLS).
3. **Backups:** Note that Atlas **M0 Free** does not provide automated Cloud Backups/PITR. Export a snapshot (`mongodump`) before going live, or upgrade to Atlas Flex/M10 if automated daily snapshots + PITR are desired.

---

## 3. Backend Deployment (Render Starter — `server/`)

1. Create a **Web Service** on Render connected to your **private GitHub repository** (or import via `render.yaml`):
   - **Plan:** Starter (`$7/month`, always-on so the 60-second hold-expiry sweeper `expireHoldsJob` runs continuously and Razorpay webhooks never hit cold-start timeouts).
   - **Region:** Singapore (lowest latency to India).
   - **Root Directory:** `server`
   - **Build Command:** `npm ci`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/v1/health`
2. Configure Environment Variables in Render Dashboard (never commit secrets):
   - `NODE_ENV=production`
   - `LOG_LEVEL=info`
   - `CLIENT_URL=https://<your-vercel-app>.vercel.app` (supports comma-separated origins)
   - `COOKIE_SAME_SITE=lax` (first-party via Vercel `/api/v1` proxy)
   - `MONGO_URI=<your MongoDB Atlas SRV connection string>`
   - `JWT_SECRET=<fresh 64+ char random hex secret>`
   - `JWT_EXPIRES_IN=1d`
   - `SEED_OWNER_NAME=<owner name>`
   - `SEED_OWNER_EMAIL=<owner email>`
   - `SEED_OWNER_PASSWORD=<owner password>` *(only needed if running `npm run seed`)*
   - `RAZORPAY_KEY_ID=<rzp_test_...>` *(Test Mode strictly enforced while `rzp_test_*`)*
   - `RAZORPAY_KEY_SECRET=<test key secret>`
   - `RAZORPAY_WEBHOOK_SECRET=<webhook secret from Step 5>`
   - `CLOUDINARY_CLOUD_NAME=<your cloud name>`
   - `CLOUDINARY_API_KEY=<your key>`
   - `CLOUDINARY_API_SECRET=<rotated secret>`
   - `SMTP_HOST=smtp.gmail.com`
   - `SMTP_PORT=587`
   - `SMTP_SECURE=false`
   - `SMTP_USER=<verified gmail address>`
   - `SMTP_PASSWORD=<rotated 16-char Gmail App Password>`
   - `SMTP_FROM_NAME=Virat Palace`
   - `SMTP_FROM_EMAIL=<verified gmail address>`
3. Verify live backend health endpoint:
   - `GET https://<your-render-service>.onrender.com/api/v1/health` returns `200 OK` with `database: "connected"`, `environment: "production"`, and `timezone: "Asia/Kolkata"`.

---

## 4. Frontend Deployment (Vercel — `client/`)

1. Before deploying `client/`, update:
   - `client/vercel.json`: replace `https://REPLACE_WITH_RENDER_BACKEND_URL/api/v1/:path*` with your exact Render HTTPS URL (`https://<your-render-service>.onrender.com/api/v1/:path*`).
   - `client/public/sitemap.xml`: update `<loc>` domain to match your production Vercel URL (or custom domain).
2. In Vercel Project Settings:
   - **Root Directory:** `client`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Environment Variables:**
     - `VITE_API_BASE_URL=/api/v1`
     - `VITE_APP_NAME=Virat Palace`
3. Verify first-party HTTP-only cookies work across Chrome, Firefox, and Safari/iOS on `/admin/login` (cookies are issued on the Vercel origin via the `/api/v1/*` proxy rewrite).

---

## 5. Razorpay Test Mode Webhook Setup (Before Any Live Switch)

1. In **Razorpay Dashboard (Test Mode) → Developers → Webhooks → Add New Webhook**:
   - **Webhook URL:** `https://<your-render-service>.onrender.com/api/v1/webhooks/razorpay`
   - **Secret:** Strong random string → save the same value as `RAZORPAY_WEBHOOK_SECRET` on Render.
   - **Active Events:** `payment.captured`, `payment.failed`, `refund.processed`.
2. Verify end-to-end Test Mode payment + webhook idempotency before considering Live Mode.
3. **Live Payments Gate:** `server/src/config/env.js` and `server/src/config/razorpay.js` intentionally reject `rzp_live_*` keys right now. Do not update this guard until the owner explicitly approves switching to Razorpay Live Mode after KYC & Test Mode verification.
