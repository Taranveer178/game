# WePlay — Cloudflare Pages + Firebase Edition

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
1. Use the existing Firebase Web App configuration in `src/services/firebase.js`, or supply it through `.env` locally and Cloudflare's build environment.
2. In Firebase Authentication, enable **Email/Password**, **Google**, and **Anonymous** sign-in. Anonymous sign-in powers temporary guest sessions; guests do not receive a profile, wallet, or saved match history.
3. Add `localhost` and your deployed hostname to Authentication's authorized domains for Google popup sign-in.
4. Enable **Cloud Firestore** and upgrade to the Firebase Blaze plan for Cloud Functions deployment. Install the referral function dependencies with `npm install --prefix functions`.
5. Publish the Firestore rules and referral function to the same Firebase project:
   ```bash
   npx firebase-tools deploy --only firestore:rules,functions --project game-f5a21
   ```
   Sign in first with `npx firebase-tools login` if prompted. The `firebase.json` file maps Firestore rules and Functions deployments.
6. To override the bundled Web App configuration, copy `.env.example` to `.env` (or add these variables in Cloudflare Pages):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`

The existing project configuration enables **Firebase Live** by default; setting these variables overrides its values.

Only use Firebase's public Web App configuration in the frontend. Never put a service-account key or other private cloud keypair in client code or a `VITE_` variable.

Live multiplayer rooms are shared through Firestore: the room browser updates as rooms open or fill, and players can join using a five-character room code without hyphens. Live matches are two-player; Tic Tac Toe, Ludo, and Snake game state is synchronized to the room. Open public-room listings hide AI-only and already-started rooms. The app does not seed Firestore with demo rooms.

Guests can choose a display name, create free private rooms, and share the room code or invite link. Guests can join free rooms but cannot enter rooms with a coin fee. Their temporary player identity is held for the browser session only; shared room state is stored as needed for multiplayer, but guest profiles, wallets, and match history are not saved.

Live Ludo and Tic Tac Toe turns have a 30-second timer. A missed turn passes to the next player; missing three turns in a row ends the game and gives the other player the win. After a live Tic Tac Toe match, the second player can accept a request to play again or leave the room. Leaving an active game through in-app navigation asks the player to confirm; if they leave, they lose and the other player wins. Ludo includes animated dice rolls, step-by-step token movement, and optional sound effects.

Players can share their referral link from their profile. A new account created with a valid code earns 500 coins, and the referrer receives 500 coins as well. Firebase Live Mode applies the reward through the deployed callable function; local test mode applies it in local storage.

To grant an account admin access, sign in once, find its UID under Firebase Authentication → Users, then set `users/{UID}.role` to the string `admin` in Firestore. The deployed rules prevent users from assigning themselves the admin role.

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
