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

## 3. Deploy to Cloudflare Pages
1. Push this folder to GitHub/GitLab (or upload `dist/` via Wrangler).
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages**:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Environment variables**: Add your `VITE_FIREBASE_*` keys (optional if deploying as Instant Test Mode).
3. `public/_redirects` (`/* /index.html 200`) is included so all React Router routes work seamlessly on Cloudflare Pages.
