# AquaPure Commerce

Water Purifier E-Commerce platform split cleanly between:
- **Android Mobile App (`mobile/`, Expo React Native v2.0.0)** — Full **Customer Store**, **Authorized Dealer B2B Portal**, and **Admin Console**, with Firebase Auth, Cloud Firestore, Expo/FCM push alerts, Razorpay WebView Checkout, and free OpenStreetMap + GPS address selection.
- **Web Admin Panel (`src/`, Vercel)** — Dedicated **AquaPure Admin Console** (signed-in administrator access only) for managing products, inventory, categories, orders, dealer KYC approvals, service dispatch, coupons, banners, notifications, Firestore explorer, and audit logs.
- **Serverless & Express Backend (`api/`, `server.ts`)** — Razorpay order creation (`/api/payments/create-order`), server-side HMAC-SHA256 verification (`/api/payments/verify`), Email & SMS notification dispatch (`/api/notifications/dispatch`), Cloudinary upload signatures (`/api/media/signature`), and channel health checks (`/api/health`).

## 1. Architecture Overview
- **Web Admin Console (`src/`)**: React 19, Vite, TypeScript, Tailwind CSS v4, Recharts. Opens directly into the Admin Console sign-in screen.
- **Mobile App (`mobile/`)**: React Native + Expo SDK 52 + TypeScript with Customer tabs (Store, Cart, Service, Orders, Account), Dealer Wholesale Portal, Admin Console (accessible to verified admin accounts), bundled studio product imagery, and light/dark themes.
- **Database & Security (`firebase-blueprint.json`, `firestore.rules`, `firestore.indexes.json`)**: 14 Cloud Firestore collections (`users`, `products`, `categories`, `carts`, `wishlists`, `orders`, `dealers`, `serviceBookings`, `notifications`, `coupons`, `reviews`, `banners`, `inventory`, `adminLogs`) protected by strict RBAC and schema validation.

## 2. Environment Setup
Copy `.env.example` to `.env` for local development (never commit `.env` or put secret keys in `VITE_*` variables):
```bash
cp .env.example .env
```
Required server-side environment variables:
- `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` (Razorpay Test Mode keys)
- `RESEND_API_KEY` or `BREVO_API_KEY` (optional, for Email notifications)
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` or `FAST2SMS_API_KEY` (optional, for SMS notifications)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (optional, for Admin image uploads)

## 3. Running Locally (Admin Web + API)
```bash
npm install
npm run dev
```
Runs on `http://localhost:3000`. Sign in with the verified administrator account to access all Admin Console sections.

## 4. Verification
```bash
npm run lint
npm run build
cd mobile && npx tsc --noEmit
```

## 5. Deploying Admin Panel + Backend API to Vercel
1. Create a GitHub repository and push this project to `main`.
2. Import the repository into [Vercel](https://vercel.com).
3. Add your environment variables from `.env.example` in **Project Settings → Environment Variables**.
4. Deploy — `vercel.json` is preconfigured with `npm run build` → `dist/` and `/api/*` serverless routing.

## 6. Building the Android APK (`mobile/`)
- **Automated (GitHub Actions)**: Pushing changes inside `mobile/**` to `main` triggers `.github/workflows/android-apk.yml` and publishes `AquaPure-Commerce.apk` under GitHub Releases (`latest-apk`).
- **Manual (Expo EAS)**:
```bash
cd mobile
npm install
npx eas login
npm run build:preview   # Installable Android APK
npm run build:prod      # Google Play AAB
```
Before building `build:prod`, configure your Firebase `google-services.json` for FCM Android push notifications in `mobile/app.json`.

### Native Google Sign-In setup
- Enable the Google provider under Firebase Authentication → Sign-in method.
- In Firebase Project Settings, register the SHA-1 and SHA-256 fingerprints for the Android signing certificate used by each APK distribution (including the EAS preview keystore), then download the refreshed `google-services.json` for package `com.aquapure.commerce`.
- Keep `mobile/firebase-applet-config.json`'s `oAuthClientId` set to this Firebase project's **Web** OAuth client ID. The Android OAuth client ID is not a substitute; the mobile app uses the native account picker and does not read or use `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`.
