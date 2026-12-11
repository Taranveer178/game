# NexusPlay — Cloudflare Pages + Firebase Edition

A ready-to-play, deploy-ready React + Vite + Tailwind CSS gaming platform built for **Cloudflare Pages** with **Firebase (Auth + Firestore)** and an **Instant Test Mode (AI Bots + localStorage)** so you can test and play all games immediately without any backend setup.

---

## 1. Test & Play Immediately (No Setup Required)
```bash
npm install
npm run dev
```
Open `http://localhost:5173` and click **"Play as Player"** or **"Test as Admin"** on the login screen.
- **Playable Games**: Tic Tac Toe Pro (vs smart AI Bot), Neon Snake Battle (Canvas arena vs AI rival snakes), and Ludo Arena (15×15 board vs AI Bots).
- **Carrom Strike**: Marked as **Future Expansion (Coming Soon)**.

---

## 2. Connect Firebase (For Live Auth & Cloud Firestore)
1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication** (Email/Password and Google).
3. Enable **Cloud Firestore** and deploy `firestore.rules`.
4. Copy `.env.example` to `.env` (or add these variables in Cloudflare Pages):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`

Once those variables are present, the app automatically switches from **Instant Test Mode** to **Firebase Live**.

---

## 3. Deploy to Cloudflare

### Cloudflare Workers (recommended when creating a Worker)

This project includes a Wrangler config and Worker entrypoint. The Worker serves Vite's `dist/` assets and routes unmatched page requests to `index.html` for React Router.

- In **Workers & Pages → Create → Workers → Connect to Git**, use `npm run build` as the build command and `npx wrangler deploy` as the deploy command.
- Set the `VITE_FIREBASE_*` variables in the build environment if using Firebase.
- Or run `npm run deploy:worker` locally after authenticating with `npx wrangler login`.

### Cloudflare Pages

If creating a Pages project instead, use the **Pages** product (not Workers):

- **Framework preset**: `Vite`
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- Add the `VITE_FIREBASE_*` build variables if using Firebase.

Cloudflare Pages serves the SPA fallback automatically when there is no top-level `404.html`.
