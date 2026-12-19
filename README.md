<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/logo-horizontal-dark.png" />
    <img src="./public/logo-horizontal.png" alt="Dear Future" width="380" />
  </picture>
</p>

<p align="center">
  An open-source, end-to-end encrypted single-page web app for writing letters to your future self or someone you care about.
</p>

<p align="center">
  <a href="./LICENSE">MIT License</a> · English &amp; Türkçe
</p>

---

## Overview

Write a letter today, optionally attach a compressed photograph, pick an opening date in the future, and lock it with a password. Your letter is encrypted entirely inside your browser using **AES-GCM (256-bit)** via the Web Crypto API. Neither the password nor the plaintext letter ever leaves your device.

On the server side, letter content is **never sent to the client before the opening date** — even as ciphertext. When the opening date arrives, a scheduled check notifies you (via optional email), and opening the letter plays a calm 3-2-1 countdown followed by a pure-CSS envelope animation.

> **Logo assets:** The original untouched logo sheet sits at `./logo.jpeg` in the repository root. Header, README, and favicon PNG derivatives in `./public/` are cropped and extracted directly from `logo.jpeg` without replacing or regenerating it.

## Features (v1)

- **Step-by-step writing experience:** Write → optional photo → opening date → preview, encrypt & confirm. Earlier steps are preserved when navigating back and forth.
- **Client-side photo compression:** Resizes and re-encodes images (`JPEG`, `PNG`, `WebP`) via `<canvas>` to keep payloads small and strip EXIF metadata.
- **True date lock:** Past dates and today cannot be selected. The server checks its own UTC clock before returning encrypted letter data.
- **End-to-end encryption:** `PBKDF2` (`SHA-256`, 600,000 iterations) + `AES-GCM` (256-bit, random 96-bit IV, AAD-bound to `id` and `unlockAt`).
- **Reminder notifications:** Browser Notification API (with permission) and optional email reminders powered by a scheduled serverless job.
- **Shareable links:** Share `/?letter=<id>&open=<YYYY-MM-DD>` with someone else (the password is never in the URL).
- **Multilingual UI:** Ships with English and Turkish. Language is auto-detected from the browser and switchable manually. Zero hard-coded UI strings.
- **Warm, accessible design:** Earth-tone palette meeting WCAG AA contrast, light cream and dark themes, mobile-first layout, and `prefers-reduced-motion` support.

## Local Setup

Requirements: **Node.js 20+**

```bash
git clone https://github.com/regexbaba/dearfuture.git
cd dearfuture
npm install
npm run dev
```

Open `http://localhost:5173`. In local development, Vite mounts the exact same serverless handlers from `server/core/` using an in-memory store if Upstash credentials are not set (data resets when the dev server restarts).

To persist letters locally, copy `.env.example` to `.env.local` and fill in your Upstash Redis REST credentials.

### Running Tests

```bash
npm test
```

Unit tests run with the built-in Node.js test runner (`node --test`) and cover:
- AES-GCM / PBKDF2 encryption, decryption, wrong-password rejection, unique IVs, AAD tampering protection, and photo attachment round-trips.
- Date-lock validation, past/today rejection, exact unlock boundaries, leap years, and cross-timezone UTC comparison.

### Production Build

```bash
npm run build
npm run preview
```

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `PUBLIC_BASE_URL` | Yes (prod) | Public site URL used in share and reminder email links (no trailing slash). |
| `UPSTASH_REDIS_REST_URL` | Yes (prod) | Upstash Redis REST endpoint (works on both Vercel and Netlify). |
| `UPSTASH_REDIS_REST_TOKEN` | Yes (prod) | Upstash Redis REST bearer token. |
| `RESEND_API_KEY` | No | Optional [Resend](https://resend.com) API key for sending opening-day email reminders. |
| `RESEND_FROM_EMAIL` | No | Sender address for reminder emails, e.g. `Dear Future <noreply@your-domain.com>`. |
| `CRON_SECRET` | Yes (prod) | Random secret bearer token used to authorize the scheduled cron endpoint. |

## Deployment

### Deploy on Vercel

1. Push the repository to GitHub/GitLab/Bitbucket and import it into Vercel.
2. Vercel detects `vercel.json` automatically (`vite` build, output directory `dist`).
3. Create an **Upstash Redis** database (directly via the Vercel Marketplace or Upstash Console) and add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
4. Add `PUBLIC_BASE_URL`, `CRON_SECRET`, and optionally `RESEND_API_KEY` / `RESEND_FROM_EMAIL`.
5. Deploy. The daily cron job (`0 9 * * *` UTC) is preconfigured in `vercel.json` for full **Vercel Hobby** plan compatibility.

> **Hourly cron option:** On Vercel Pro (or an external scheduler), change `"schedule"` in `vercel.json` from `"0 9 * * *"` to `"0 * * * *"` to check due letters every hour instead of once daily.

### Deploy on Netlify

1. Import the repository into Netlify.
2. Netlify reads `netlify.toml` (`npm run build`, publish `dist`, functions `netlify/functions`).
3. Add the environment variables from the table above in **Site configuration → Environment variables**.
4. Deploy. The scheduled function in `netlify/functions/check-letters.mjs` runs daily at `09:00 UTC` (`0 9 * * *`).

> **Hourly cron option:** Update `schedule: '0 9 * * *'` inside `netlify/functions/check-letters.mjs` to `'0 * * * *'` if you prefer hourly checks.

## Privacy & Data Handling

- **Zero-knowledge encryption:** Letters and photos are encrypted inside the browser before upload using a key derived from your password via PBKDF2-SHA256. The password and derived key are never transmitted, logged, or stored on the server or in `localStorage`.
- **Irrecoverable passwords:** If you forget your password, **the letter can never be decrypted or recovered** — not by the app author, not by the hosting provider.
- **No early ciphertext exposure:** Before `unlockAt` (checked strictly against the server's UTC clock), the API returns only minimal non-sensitive status metadata (`unlockAt`, `hasAttachment`, `isUnlocked: false`). Even the encrypted payload is withheld until the opening date.
- **Tamper detection:** Each encrypted payload binds the letter `id`, `unlockAt`, and payload kind as AES-GCM Additional Authenticated Data (AAD). Altering the unlock date on the server invalidates decryption.
- **Photo metadata stripping:** Re-encoding attachments through HTML5 `<canvas>` strips EXIF metadata (including GPS coordinates and camera details) prior to encryption.
- **Optional reminder email:** If provided, your email address is stored separately from the encrypted letter purely to send a single opening-day reminder link. Reminder emails never contain letter content.
- **No tracking or accounts:** Dear Future uses no analytics, cookies, or third-party trackers. Only your UI language and theme preferences are stored in `localStorage`.

## Roadmap

The following features are intentionally out of scope for v1 and planned for future exploration:

- User accounts and letter history dashboards
- Paid plans or hosted storage tiers
- Writing prompts and guided reflections
- Shared / collaborative time capsules
- Local backup and encrypted export archives

## Contributing

Contributions, bug reports, security notes, and new language translations are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) first.

## License

Released under the [MIT License](./LICENSE).
