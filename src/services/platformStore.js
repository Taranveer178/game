import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInAnonymously,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  runTransaction,
  writeBatch,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions, googleProvider, isFirebaseConfigured } from './firebase';

export const TURN_DURATION_SECONDS = 30;
const TURN_DURATION_MS = TURN_DURATION_SECONDS * 1000;
const MAX_CONSECUTIVE_TURN_TIMEOUTS = 3;

const LS_KEYS = {
  USERS: 'nx_cf_users',
  CURRENT_UID: 'nx_cf_current_uid',
  ROOMS: 'nx_cf_rooms',
  TXS: 'nx_cf_txs',
  MATCHES: 'nx_cf_matches',
  GAMES: 'nx_cf_games',
};
const GUEST_SESSION_KEY = 'nx_cf_guest_session';

function makeGuestUser(id, username) {
  return {
    id,
    username,
    avatar: '/avatars/cyan-owl.svg',
    role: 'guest',
    isGuest: true,
  };
}

export function getGuestUser(id) {
  const savedGuest = JSON.parse(sessionStorage.getItem(GUEST_SESSION_KEY) || 'null');
  if (!id && !savedGuest?.id) return null;
  return makeGuestUser(id || savedGuest.id, savedGuest?.username || 'Guest');
}

export async function beginGuestSession(username) {
  const name = username.trim();
  if (name.length < 2 || name.length > 20) {
    throw new Error('Choose a name between 2 and 20 characters');
  }

  if (isFirebaseConfigured) {
    let credential;
    if (auth.currentUser?.isAnonymous) {
      credential = { user: auth.currentUser };
    } else {
      try {
        credential = await signInAnonymously(auth);
      } catch (error) {
        if (['auth/admin-restricted-operation', 'auth/operation-not-allowed'].includes(error.code)) {
          throw new Error(
            'Guest sign-in is disabled in Firebase. Enable the Anonymous provider in Firebase Console under Authentication > Sign-in method, then try again.'
          );
        }
        throw error;
      }
    }
    const guest = makeGuestUser(credential.user.uid, name);
    sessionStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(guest));
    return guest;
  }

  localStorage.removeItem(LS_KEYS.CURRENT_UID);
  const guest = makeGuestUser(`guest_${randCode(12)}`, name);
  sessionStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(guest));
  return guest;
}

export const DEFAULT_GAMES = [
  {
    slug: 'ludo',
    name: 'Ludo Arena',
    tagline: '2–4 Player Classic Strategy Board',
    description: 'Roll the dice, race your 4 tokens around the board, use safe zones, and capture rivals.',
    minPlayers: 2,
    maxPlayers: 4,
    isEnabled: true,
    isComingSoon: false,
    commissionPercent: 10,
    tiers: [
      { tier: 'Beginner', entryFee: 50, maxPlayers: 2 },
      { tier: 'Classic', entryFee: 100, maxPlayers: 4 },
      { tier: 'Pro', entryFee: 250, maxPlayers: 4 },
      { tier: 'Expert', entryFee: 500, maxPlayers: 4 },
    ],
  },
  {
    slug: 'snake',
    name: 'Neon Snake Battle',
    tagline: 'Real-Time Multiplayer Survival Arena',
    description: 'Outmaneuver opponents in a high-speed neon grid. Eat orbs to grow and survive.',
    minPlayers: 2,
    maxPlayers: 4,
    isEnabled: true,
    isComingSoon: false,
    commissionPercent: 10,
    tiers: [
      { tier: 'Beginner', entryFee: 50, maxPlayers: 2 },
      { tier: 'Classic', entryFee: 100, maxPlayers: 4 },
      { tier: 'Pro', entryFee: 250, maxPlayers: 4 },
      { tier: 'Expert', entryFee: 500, maxPlayers: 4 },
    ],
  },
  {
    slug: 'tictactoe',
    name: 'Tic Tac Toe Pro',
    tagline: '1v1 Instant Tactical Duel',
    description: 'Fast-paced 2-player tactical duels with quick replays and automatic coin refunds after a draw.',
    minPlayers: 2,
    maxPlayers: 2,
    isEnabled: true,
    isComingSoon: false,
    commissionPercent: 10,
    tiers: [
      { tier: 'Beginner', entryFee: 50, maxPlayers: 2 },
      { tier: 'Classic', entryFee: 100, maxPlayers: 2 },
      { tier: 'Pro', entryFee: 250, maxPlayers: 2 },
      { tier: 'Expert', entryFee: 500, maxPlayers: 2 },
    ],
  },
  {
    slug: 'carrom',
    name: 'Carrom Strike',
    tagline: 'Future Expansion — Coming Soon',
    description: 'Strike and pocket coins in real-time Carrom. Planned for future release.',
    minPlayers: 2,
    maxPlayers: 4,
    isEnabled: false,
    isComingSoon: true,
    commissionPercent: 10,
    tiers: [],
  },
];

function randCode(len = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function ensureLocalSeed() {
  if (!localStorage.getItem(LS_KEYS.GAMES)) {
    writeLS(LS_KEYS.GAMES, DEFAULT_GAMES);
  }
  const users = readLS(LS_KEYS.USERS, []);
  if (users.length === 0) {
    const admin = {
      id: 'local_admin_1',
      userId: 'WPG-ADMIN1',
      username: 'NexusAdmin',
      email: 'admin@nexusplay.local',
      password: 'Admin@123',
      role: 'admin',
      isBlocked: false,
      coinBalance: 5000,
      referralCode: 'WP-ADMIN1',
      avatar: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=NexusAdmin',
      lastDailyRewardAt: null,
      dailyStreak: 0,
      stats: { gamesPlayed: 12, wins: 9, losses: 2, draws: 1, totalCoinsEarned: 2400 },
      createdAt: new Date().toISOString(),
    };
    writeLS(LS_KEYS.USERS, [admin]);
  }
}

// --- AUTH ---
export async function getCurrentUser() {
  if (isFirebaseConfigured) {
    const fbUser = auth.currentUser;
    if (!fbUser) return null;
    if (fbUser.isAnonymous) return getGuestUser(fbUser.uid);
    const snap = await getDoc(doc(db, 'users', fbUser.uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  }
  ensureLocalSeed();
  const uid = localStorage.getItem(LS_KEYS.CURRENT_UID);
  if (uid) {
    const users = readLS(LS_KEYS.USERS, []);
    const user = users.find((entry) => entry.id === uid);
    if (user) return user;
  }
  return getGuestUser();
}

async function applyReferralReward(code) {
  if (!code) return '';

  try {
    const applyReferral = httpsCallable(functions, 'applyReferral');
    const response = await applyReferral({ code });
    if (response.data?.applied || response.data?.reason === 'already-applied') return '';
    if (response.data?.reason === 'invalid-code') {
      return 'Your account was created, but that referral code was not found. No referral bonus was applied.';
    }
    if (response.data?.reason === 'self-referral') {
      return 'Your account was created, but a referral code cannot refer you to yourself.';
    }
    return 'Your account was created, but the referral bonus was not applied. Please check the referral code.';
  } catch (error) {
    console.error('Unable to apply referral rewards:', error);
    const reason = error.code === 'functions/not-found'
      ? 'The referral function is not deployed yet. Deploy Firebase Functions and try again.'
      : error.message || 'Please try again later.';
    return `Your account was created, but its referral reward could not be applied. ${reason}`;
  }
}

export async function registerUser({ username, email, password, referralCode }) {
  if (isFirebaseConfigured) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const profile = {
      userId: `WPG-${randCode(6)}`,
      username: username.trim(),
      email: email.toLowerCase().trim(),
      role: 'user',
      isBlocked: false,
      coinBalance: 1000,
      referralCode: `WP-${randCode(6)}`,
      referredByCode: referralCode?.trim().toUpperCase() || null,
      avatar: `https://api.dicebear.com/9.x/bottts-neutral/svg?seed=${encodeURIComponent(username.trim())}`,
      lastDailyRewardAt: null,
      dailyStreak: 0,
      stats: { gamesPlayed: 0, wins: 0, losses: 0, draws: 0, totalCoinsEarned: 0 },
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'users', cred.user.uid), profile);
    await addDoc(collection(db, 'transactions'), {
      userId: cred.user.uid,
      type: 'WELCOME_BONUS',
      direction: 'credit',
      amount: 1000,
      balanceAfter: 1000,
      description: 'Welcome bonus for joining WePlay',
      createdAt: new Date().toISOString(),
    });
    const referralNotice = await applyReferralReward(profile.referredByCode);
    return { user: await getCurrentUser(), referralNotice };
  }

  ensureLocalSeed();
  const users = readLS(LS_KEYS.USERS, []);
  if (users.some((u) => u.email === email.toLowerCase().trim() || u.username === username.trim())) {
    throw new Error('Username or email is already registered');
  }
  const newUser = {
    id: `local_${Date.now()}`,
    userId: `WPG-${randCode(6)}`,
    username: username.trim(),
    email: email.toLowerCase().trim(),
    password,
    role: 'user',
    isBlocked: false,
    coinBalance: 1000,
    referralCode: `WP-${randCode(6)}`,
    referredByCode: referralCode?.trim().toUpperCase() || null,
    avatar: `https://api.dicebear.com/9.x/bottts-neutral/svg?seed=${encodeURIComponent(username.trim())}`,
    lastDailyRewardAt: null,
    dailyStreak: 0,
    stats: { gamesPlayed: 0, wins: 0, losses: 0, draws: 0, totalCoinsEarned: 0 },
    createdAt: new Date().toISOString(),
  };

  const txs = readLS(LS_KEYS.TXS, []);
  txs.unshift({
    id: `tx_${Date.now()}`,
    userId: newUser.id,
    type: 'WELCOME_BONUS',
    direction: 'credit',
    amount: 1000,
    balanceAfter: 1000,
    description: 'Welcome bonus for joining WePlay',
    createdAt: new Date().toISOString(),
  });

  let referralNotice = '';
  if (referralCode && referralCode.trim()) {
    const refUser = users.find((u) => u.referralCode === referralCode.trim().toUpperCase());
    if (refUser && refUser.id !== newUser.id) {
      const bonus = 500;
      refUser.coinBalance += bonus;
      refUser.stats.totalCoinsEarned += bonus;
      newUser.coinBalance += bonus;
      newUser.stats.totalCoinsEarned += bonus;
      txs.unshift({
        id: `tx_ref_${Date.now()}`,
        userId: newUser.id,
        type: 'REFERRAL_BONUS',
        direction: 'credit',
        amount: bonus,
        balanceAfter: newUser.coinBalance,
        description: `Referral bonus for joining with ${refUser.username}'s code`,
        createdAt: new Date().toISOString(),
      });
      txs.unshift({
        id: `tx_referrer_${Date.now()}`,
        userId: refUser.id,
        type: 'REFERRAL_BONUS',
        direction: 'credit',
        amount: bonus,
        balanceAfter: refUser.coinBalance,
        description: `Referral bonus for inviting ${newUser.username}`,
        createdAt: new Date().toISOString(),
      });
    } else {
      referralNotice = 'Your account was created, but that referral code was not found. No referral bonus was applied.';
    }
  }

  users.push(newUser);
  writeLS(LS_KEYS.USERS, users);
  writeLS(LS_KEYS.TXS, txs);
  localStorage.setItem(LS_KEYS.CURRENT_UID, newUser.id);
  return { user: newUser, referralNotice };
}

export async function loginUser({ email, password }) {
  if (isFirebaseConfigured) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const snap = await getDoc(doc(db, 'users', cred.user.uid));
    if (!snap.exists()) throw new Error('Profile not found');
    const data = snap.data();
    if (data.isBlocked) {
      await signOut(auth);
      throw new Error('Your account has been suspended');
    }
    return { id: snap.id, ...data };
  }

  ensureLocalSeed();
  const users = readLS(LS_KEYS.USERS, []);
  const user = users.find(
    (u) => (u.email === email.toLowerCase().trim() || u.username === email.trim()) && u.password === password
  );
  if (!user) throw new Error('Invalid email/username or password');
  if (user.isBlocked) throw new Error('Your account has been suspended');
  localStorage.setItem(LS_KEYS.CURRENT_UID, user.id);
  return user;
}

export async function loginInstantTestPlayer(asAdmin = false) {
  ensureLocalSeed();
  const users = readLS(LS_KEYS.USERS, []);
  if (asAdmin) {
    const admin = users.find((u) => u.role === 'admin');
    localStorage.setItem(LS_KEYS.CURRENT_UID, admin.id);
    return admin;
  }
  let demo = users.find((u) => u.email === 'player@nexusplay.local');
  if (!demo) {
    const result = await registerUser({
      username: `Player_${randCode(3)}`,
      email: 'player@nexusplay.local',
      password: 'Password123',
    });
    demo = result.user;
  } else {
    localStorage.setItem(LS_KEYS.CURRENT_UID, demo.id);
  }
  return demo;
}

export async function loginWithGoogle(referralCode = '') {
  if (!isFirebaseConfigured) {
    throw new Error('Add Firebase credentials in .env to enable Google Sign-In');
  }
  const cred = await signInWithPopup(auth, googleProvider);
  const ref = doc(db, 'users', cred.user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    const profile = {
      userId: `WPG-${randCode(6)}`,
      username: cred.user.displayName || `Player_${randCode(4)}`,
      email: cred.user.email,
      role: 'user',
      isBlocked: false,
      coinBalance: 1000,
      referralCode: `WP-${randCode(6)}`,
      referredByCode: referralCode?.trim().toUpperCase() || null,
      avatar: '/avatars/neon-orbit.svg',
      lastDailyRewardAt: null,
      dailyStreak: 0,
      stats: { gamesPlayed: 0, wins: 0, losses: 0, draws: 0, totalCoinsEarned: 0 },
      createdAt: new Date().toISOString(),
    };
    const txRef = doc(collection(db, 'transactions'));
    const batch = writeBatch(db);
    batch.set(ref, profile);
    batch.set(txRef, {
      userId: cred.user.uid,
      type: 'WELCOME_BONUS',
      direction: 'credit',
      amount: 1000,
      balanceAfter: 1000,
      description: 'Welcome bonus for joining WePlay',
      createdAt: new Date().toISOString(),
    });
    await batch.commit();
    const referralNotice = await applyReferralReward(profile.referredByCode);
    return { user: await getCurrentUser(), referralNotice };
  }
  const profile = { id: snap.id, ...snap.data() };
  if (profile.isBlocked) {
    await signOut(auth);
    throw new Error('Your account has been suspended');
  }
  return { user: profile, referralNotice: '' };
}

export async function sendResetPassword(email) {
  if (isFirebaseConfigured) {
    await sendPasswordResetEmail(auth, email);
    return 'Password reset email sent via Firebase Auth.';
  }
  return 'In Local Test Mode, password resets are simulated. Use Instant Test Player or create a new local account.';
}

export async function logoutUser() {
  if (isFirebaseConfigured) {
    if (auth.currentUser?.isAnonymous) {
      await deleteUser(auth.currentUser);
    } else {
      await signOut(auth);
    }
  } else {
    localStorage.removeItem(LS_KEYS.CURRENT_UID);
  }
  sessionStorage.removeItem(GUEST_SESSION_KEY);
}

export async function updateUserProfile(uid, { username, avatar }) {
  if (isFirebaseConfigured) {
    await updateDoc(doc(db, 'users', uid), { username, avatar });
    const snap = await getDoc(doc(db, 'users', uid));
    return { id: snap.id, ...snap.data() };
  }
  const users = readLS(LS_KEYS.USERS, []);
  const idx = users.findIndex((u) => u.id === uid);
  if (idx !== -1) {
    users[idx] = { ...users[idx], username, avatar };
    writeLS(LS_KEYS.USERS, users);
    return users[idx];
  }
  throw new Error('User not found');
}

export async function changeUserPassword(currentPassword, newPassword) {
  if (newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters');
  }

  if (isFirebaseConfigured) {
    const currentUser = auth.currentUser;
    if (!currentUser?.email) throw new Error('No signed-in email account was found');
    if (!currentUser.providerData.some((provider) => provider.providerId === 'password')) {
      throw new Error('This account does not use an email password. Change its password with your sign-in provider.');
    }

    const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
    await reauthenticateWithCredential(currentUser, credential);
    await updatePassword(currentUser, newPassword);
    return;
  }

  ensureLocalSeed();
  const uid = localStorage.getItem(LS_KEYS.CURRENT_UID);
  const users = readLS(LS_KEYS.USERS, []);
  const user = users.find((entry) => entry.id === uid);
  if (!user) throw new Error('User not found');
  if (user.password !== currentPassword) throw new Error('Current password is incorrect');
  user.password = newPassword;
  writeLS(LS_KEYS.USERS, users);
}

// --- WALLET & DAILY REWARD ---
export async function claimDailyReward(uid) {
  const now = Date.now();
  const cooldown = 24 * 60 * 60 * 1000;

  if (isFirebaseConfigured) {
    const userRef = doc(db, 'users', uid);
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      const u = snap.data();
      const last = u.lastDailyRewardAt ? new Date(u.lastDailyRewardAt).getTime() : 0;
      if (last && now - last < cooldown) {
        throw new Error('Daily reward already claimed. Come back tomorrow!');
      }
      const streak = last && now - last < cooldown * 2 ? (u.dailyStreak || 0) + 1 : 1;
      const amount = 100 + Math.min((streak - 1) * 15, 100);
      const newBalance = (u.coinBalance || 0) + amount;
      tx.update(userRef, {
        coinBalance: newBalance,
        dailyStreak: streak,
        lastDailyRewardAt: new Date(now).toISOString(),
        'stats.totalCoinsEarned': (u.stats?.totalCoinsEarned || 0) + amount,
      });
      return { amount, newBalance, streak };
    });
    await addDoc(collection(db, 'transactions'), {
      userId: uid,
      type: 'DAILY_REWARD',
      direction: 'credit',
      amount: result.amount,
      balanceAfter: result.newBalance,
      description: `Daily login reward (Day ${result.streak} streak)`,
      createdAt: new Date().toISOString(),
    });
    return result;
  }

  const users = readLS(LS_KEYS.USERS, []);
  const u = users.find((x) => x.id === uid);
  const last = u.lastDailyRewardAt ? new Date(u.lastDailyRewardAt).getTime() : 0;
  if (last && now - last < cooldown) {
    throw new Error('Daily reward already claimed. Come back tomorrow!');
  }
  const streak = last && now - last < cooldown * 2 ? (u.dailyStreak || 0) + 1 : 1;
  const amount = 100 + Math.min((streak - 1) * 15, 100);
  u.coinBalance += amount;
  u.dailyStreak = streak;
  u.lastDailyRewardAt = new Date(now).toISOString();
  u.stats.totalCoinsEarned += amount;
  writeLS(LS_KEYS.USERS, users);

  const txs = readLS(LS_KEYS.TXS, []);
  txs.unshift({
    id: `tx_${Date.now()}`,
    userId: uid,
    type: 'DAILY_REWARD',
    direction: 'credit',
    amount,
    balanceAfter: u.coinBalance,
    description: `Daily login reward (Day ${streak} streak)`,
    createdAt: new Date().toISOString(),
  });
  writeLS(LS_KEYS.TXS, txs);
  return { amount, newBalance: u.coinBalance, streak };
}

export async function getUserTransactions(uid) {
  if (isFirebaseConfigured) {
    const q = query(
      collection(db, 'transactions'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  return readLS(LS_KEYS.TXS, []).filter((t) => t.userId === uid);
}

export async function getUserMatches(uid) {
  if (isFirebaseConfigured) {
    const q = query(collection(db, 'matches'), orderBy('endedAt', 'desc'), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((m) => m.players?.some((p) => p.userId === uid));
  }
  return readLS(LS_KEYS.MATCHES, []).filter((m) => m.players?.some((p) => p.userId === uid));
}

// --- ROOMS & MATCH SETTLEMENT ---
export async function listPublicRooms(gameType = '') {
  if (isFirebaseConfigured) {
    const q = query(collection(db, 'rooms'), where('isPrivate', '==', false));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((r) => isJoinableRoom(r, gameType));
  }
  const rooms = readLS(LS_KEYS.ROOMS, []);
  return rooms.filter((room) => isJoinableRoom(room, gameType));
}

function isJoinableRoom(room, gameType = '') {
  return (
    !room.isPrivate &&
    !room.vsBot &&
    room.status === 'waiting' &&
    Array.isArray(room.players) &&
    room.players.length < room.maxPlayers &&
    (!gameType || room.gameType === gameType)
  );
}

export function subscribeToPublicRooms(onRooms, onError) {
  if (isFirebaseConfigured) {
    const q = query(collection(db, 'rooms'), where('isPrivate', '==', false));
    return onSnapshot(
      q,
      (snapshot) => {
        onRooms(
          snapshot.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((room) => isJoinableRoom(room))
        );
      },
      onError
    );
  }

  const publishRooms = () => {
    try {
      const rooms = readLS(LS_KEYS.ROOMS, []);
      onRooms(rooms.filter((room) => isJoinableRoom(room)));
    } catch (error) {
      onError?.(error);
    }
  };
  publishRooms();
  window.addEventListener('storage', publishRooms);
  return () => window.removeEventListener('storage', publishRooms);
}

export async function createOrJoinRoom({ gameType, tier = 'Classic', entryFee = 100, maxPlayers = 2, isPrivate = false, name, user, vsBot = false }) {
  if (!Number.isFinite(entryFee) || entryFee < 0) {
    throw new Error('Room entry fee must be a non-negative number');
  }
  if (user.isGuest && entryFee !== 0) {
    throw new Error('Guest rooms must be free to play');
  }
  if (!user.isGuest && user.coinBalance < entryFee) {
    throw new Error(`You need ${entryFee} coins to enter this room`);
  }

  const roomCode = randCode(5);
  const players = [
    {
      userId: user.id,
      username: user.username,
      avatar: user.avatar,
      seatIndex: 0,
      isBot: false,
    },
  ];

  // In Instant Test Mode (or when vsBot requested), add AI opponent(s) so player can play immediately
  if (vsBot) {
    const botCount = gameType === 'tictactoe' ? 1 : Math.min(maxPlayers - 1, 3);
    const botNames = ['CyberBot', 'NovaAI', 'ApexBot'];
    for (let i = 0; i < botCount; i++) {
      players.push({
        userId: `bot_${i + 1}`,
        username: botNames[i],
        avatar: `https://api.dicebear.com/9.x/bottts-neutral/svg?seed=${botNames[i]}`,
        seatIndex: i + 1,
        isBot: true,
      });
    }
  }

  const roomPayload = {
    roomCode,
    name: name || `${gameType.toUpperCase()} ${tier} Arena`,
    gameType,
    tier,
    entryFee,
    minPlayers: 2,
    maxPlayers: gameType === 'tictactoe' || (isFirebaseConfigured && !vsBot) ? 2 : maxPlayers,
    isPrivate,
    vsBot,
    status: vsBot ? 'playing' : 'waiting',
    players,
    createdAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured) {
    if (user.isGuest) {
      const docRef = await addDoc(collection(db, 'rooms'), roomPayload);
      return { id: docRef.id, ...roomPayload };
    }
    const balanceAfter = await runTransaction(db, async (tx) => {
      const uRef = doc(db, 'users', user.id);
      const uSnap = await tx.get(uRef);
      const bal = uSnap.data().coinBalance || 0;
      if (bal < entryFee) throw new Error('Insufficient virtual coins');
      tx.update(uRef, { coinBalance: bal - entryFee });
      return bal - entryFee;
    });
    await addDoc(collection(db, 'transactions'), {
      userId: user.id,
      type: 'ROOM_ENTRY',
      direction: 'debit',
      amount: entryFee,
      balanceAfter,
      description: `Entry fee for ${gameType.toUpperCase()} (${roomCode})`,
      createdAt: new Date().toISOString(),
    });
    const docRef = await addDoc(collection(db, 'rooms'), roomPayload);
    return { id: docRef.id, ...roomPayload };
  }

  const users = readLS(LS_KEYS.USERS, []);
  const u = users.find((x) => x.id === user.id);
  if (!user.isGuest && u && entryFee > 0) {
    u.coinBalance -= entryFee;
    writeLS(LS_KEYS.USERS, users);
    const txs = readLS(LS_KEYS.TXS, []);
    txs.unshift({
      id: `tx_${Date.now()}`,
      userId: user.id,
      type: 'ROOM_ENTRY',
      direction: 'debit',
      amount: entryFee,
      balanceAfter: u.coinBalance,
      description: `Entry fee for ${gameType.toUpperCase()} (${roomCode})`,
      createdAt: new Date().toISOString(),
    });
    writeLS(LS_KEYS.TXS, txs);
  }

  const room = { id: `room_${Date.now()}`, ...roomPayload };
  const rooms = readLS(LS_KEYS.ROOMS, []);
  rooms.unshift(room);
  writeLS(LS_KEYS.ROOMS, rooms);
  return room;
}

export async function getRoomByIdOrCode(idOrCode) {
  const normalizedRoomCode = idOrCode.trim().replace(/-/g, '').toUpperCase();
  let room = null;
  if (isFirebaseConfigured) {
    const byId = await getDoc(doc(db, 'rooms', idOrCode));
    if (byId.exists()) {
      room = { id: byId.id, ...byId.data() };
    } else {
      const q = query(collection(db, 'rooms'), where('roomCode', '==', normalizedRoomCode));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const d = snap.docs[0];
        room = { id: d.id, ...d.data() };
      }
    }
  } else {
    const rooms = readLS(LS_KEYS.ROOMS, []);
    room = rooms.find((r) => r.id === idOrCode || r.roomCode === normalizedRoomCode) || null;
  }

  if (!room) throw new Error('Room not found');
  if (!Number.isFinite(room.entryFee) || room.entryFee < 0) {
    throw new Error('This room has an invalid entry fee');
  }
  return room;
}

export async function joinExistingRoom(idOrCode, user) {
  if (isFirebaseConfigured) {
    const targetDoc = await getRoomByIdOrCode(idOrCode);
    const alreadyIn = targetDoc.players.some((p) => p.userId === user.id);
    if (alreadyIn) return targetDoc;
    if (targetDoc.status !== 'waiting') throw new Error('This room has already started');
    if (targetDoc.players.length >= targetDoc.maxPlayers) throw new Error('Room is full');
    if (user.isGuest && targetDoc.entryFee !== 0) {
      throw new Error('Guests can only join free rooms');
    }
    if (user.isGuest) {
      await runTransaction(db, async (tx) => {
        const rRef = doc(db, 'rooms', targetDoc.id);
        const rSnap = await tx.get(rRef);
        if (!rSnap.exists()) throw new Error('Room not found');
        const rData = rSnap.data();
        if (rData.players.some((p) => p.userId === user.id)) return;
        if (rData.status !== 'waiting') throw new Error('This room has already started');
        if (rData.players.length >= rData.maxPlayers) throw new Error('Room is full');
        if (rData.entryFee !== 0) throw new Error('Guests can only join free rooms');
        const updatedPlayers = [
          ...rData.players,
          { userId: user.id, username: user.username, avatar: user.avatar, seatIndex: rData.players.length, isBot: false },
        ];
        tx.update(rRef, {
          players: updatedPlayers,
          status: updatedPlayers.length >= rData.minPlayers ? 'playing' : 'waiting',
        });
      });
      const refreshed = await getDoc(doc(db, 'rooms', targetDoc.id));
      return { id: refreshed.id, ...refreshed.data() };
    }
    if (user.coinBalance < targetDoc.entryFee) throw new Error(`Need ${targetDoc.entryFee} coins to join`);

    const didJoin = await runTransaction(db, async (tx) => {
      const uRef = doc(db, 'users', user.id);
      const rRef = doc(db, 'rooms', targetDoc.id);
      const uSnap = await tx.get(uRef);
      const rSnap = await tx.get(rRef);
      if (!rSnap.exists()) throw new Error('Room not found');
      const bal = uSnap.data().coinBalance || 0;
      const rData = rSnap.data();
      if (rData.players.some((p) => p.userId === user.id)) return false;
      if (rData.players.length >= rData.maxPlayers) throw new Error('Room is full');
      if (bal < rData.entryFee) throw new Error('Insufficient coins');
      const updatedPlayers = [
        ...rData.players,
        { userId: user.id, username: user.username, avatar: user.avatar, seatIndex: rData.players.length, isBot: false },
      ];
      tx.update(uRef, { coinBalance: bal - rData.entryFee });
      tx.update(rRef, {
        players: updatedPlayers,
        status: updatedPlayers.length >= rData.minPlayers ? 'playing' : 'waiting',
      });
      return true;
    });

    if (didJoin) {
      const uSnap = await getDoc(doc(db, 'users', user.id));
      await addDoc(collection(db, 'transactions'), {
        userId: user.id,
        type: 'ROOM_ENTRY',
        direction: 'debit',
        amount: targetDoc.entryFee,
        balanceAfter: (uSnap.data()?.coinBalance || 0),
        description: `Entry fee for ${targetDoc.gameType.toUpperCase()} (${targetDoc.roomCode})`,
        createdAt: new Date().toISOString(),
      });
    }

    const refreshed = await getDoc(doc(db, 'rooms', targetDoc.id));
    return { id: refreshed.id, ...refreshed.data() };
  }

  const room = await getRoomByIdOrCode(idOrCode);
  const alreadyIn = room.players.some((p) => p.userId === user.id);
  if (alreadyIn) return room;
  if (room.status !== 'waiting') throw new Error('This room has already started');
  if (room.players.length >= room.maxPlayers) throw new Error('Room is full');
  if (user.isGuest && room.entryFee !== 0) throw new Error('Guests can only join free rooms');
  if (!user.isGuest && user.coinBalance < room.entryFee) throw new Error(`Need ${room.entryFee} coins to join`);

  room.players.push({
    userId: user.id,
    username: user.username,
    avatar: user.avatar,
    seatIndex: room.players.length,
    isBot: false,
  });
  if (room.players.length >= room.minPlayers) room.status = 'playing';

  const users = readLS(LS_KEYS.USERS, []);
  const u = users.find((x) => x.id === user.id);
  if (!user.isGuest && u) {
    u.coinBalance -= room.entryFee;
    writeLS(LS_KEYS.USERS, users);
  }

  if (!user.isGuest && room.entryFee > 0) {
    const txs = readLS(LS_KEYS.TXS, []);
    txs.unshift({
      id: `tx_${Date.now()}`,
      userId: user.id,
      type: 'ROOM_ENTRY',
      direction: 'debit',
      amount: room.entryFee,
      balanceAfter: u?.coinBalance || 0,
      description: `Entry fee for ${room.gameType.toUpperCase()} (${room.roomCode})`,
      createdAt: new Date().toISOString(),
    });
    writeLS(LS_KEYS.TXS, txs);
  }
  const rooms = readLS(LS_KEYS.ROOMS, []);
  const roomIndex = rooms.findIndex((entry) => entry.id === room.id);
  if (roomIndex === -1) throw new Error('Room not found');
  rooms[roomIndex] = room;
  writeLS(LS_KEYS.ROOMS, rooms);
  return room;
}

export async function playTicTacToeMove(roomId, userId, cellIndex) {
  const winLines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'tictactoe' || room.vsBot) throw new Error('This is not a live Tic Tac Toe room');
    if (!room.players.some((player) => player.userId === userId)) throw new Error('You are not in this room');
    if (room.players.length < room.minPlayers) throw new Error('Waiting for another player to join');

    const now = Date.now();
    const state = room.gameState || {
      board: Array(9).fill(null),
      turnSymbol: 'X',
      result: null,
      revision: 0,
      turnExpiresAt: now + TURN_DURATION_MS,
      timeoutCounts: {},
      matchId: room.id,
    };
    if (state.result) throw new Error('This match has already ended');
    if (state.turnExpiresAt && now >= state.turnExpiresAt) throw new Error('Your turn time has expired');
    const currentPlayerIndex = state.turnSymbol === 'X' ? 0 : 1;
    if (room.players[currentPlayerIndex]?.userId !== userId) throw new Error('Wait for your turn');
    if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex > 8 || state.board[cellIndex] !== null) {
      throw new Error('That square is not available');
    }

    const board = [...state.board];
    board[cellIndex] = state.turnSymbol;
    let result = null;
    for (const line of winLines) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        result = { winnerSymbol: board[a], line, isDraw: false };
        break;
      }
    }
    if (!result && board.every(Boolean)) result = { winnerSymbol: null, line: null, isDraw: true };

    const nextState = {
      board,
      turnSymbol: result ? state.turnSymbol : state.turnSymbol === 'X' ? 'O' : 'X',
      result,
      revision: (state.revision || 0) + 1,
      turnExpiresAt: result ? null : now + TURN_DURATION_MS,
      timeoutCounts: { ...(state.timeoutCounts || {}), [userId]: 0 },
      matchId: state.matchId || room.id,
    };
    transaction.update(roomRef, { gameState: nextState });
    return nextState;
  });
}

export async function initializeTicTacToeGame(roomId, userId) {
  const newMatchId = doc(collection(db, 'matches')).id;
  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'tictactoe' || room.vsBot) throw new Error('This is not a live Tic Tac Toe room');
    if (!room.players.some((player) => player.userId === userId)) throw new Error('You are not in this room');
    if (room.players.length < room.minPlayers) throw new Error('Waiting for another player to join');

    const state = room.gameState || {
      board: Array(9).fill(null),
      turnSymbol: 'X',
      result: null,
      revision: 0,
      timeoutCounts: {},
    };
    if (state.result || (state.turnExpiresAt && state.matchId)) return state;

    const nextState = {
      ...state,
      turnExpiresAt: state.turnExpiresAt || Date.now() + TURN_DURATION_MS,
      matchId: state.matchId || newMatchId,
    };
    transaction.update(roomRef, { gameState: nextState });
    return nextState;
  });
}

export async function expireTicTacToeTurn(roomId, expectedRevision) {
  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'tictactoe' || room.vsBot) throw new Error('This is not a live Tic Tac Toe room');

    const state = room.gameState;
    if (!state || state.result || (state.revision || 0) !== expectedRevision) return state || null;
    if (!state.turnExpiresAt || Date.now() < state.turnExpiresAt) return state;

    const currentPlayerIndex = state.turnSymbol === 'X' ? 0 : 1;
    const currentPlayer = room.players[currentPlayerIndex];
    if (!currentPlayer) throw new Error('The active player is missing from this room');
    const timeoutCounts = {
      ...(state.timeoutCounts || {}),
      [currentPlayer.userId]: (state.timeoutCounts?.[currentPlayer.userId] || 0) + 1,
    };
    const timedOutCount = timeoutCounts[currentPlayer.userId];
    const nextState = {
      ...state,
      revision: expectedRevision + 1,
      timeoutCounts,
      turnExpiresAt: Date.now() + TURN_DURATION_MS,
    };

    if (timedOutCount >= MAX_CONSECUTIVE_TURN_TIMEOUTS) {
      const winnerIndex = currentPlayerIndex === 0 ? 1 : 0;
      nextState.result = {
        winnerSymbol: winnerIndex === 0 ? 'X' : 'O',
        line: null,
        isDraw: false,
        reason: 'forfeit',
      };
      nextState.forfeitedUserId = currentPlayer.userId;
      nextState.turnExpiresAt = null;
      transaction.update(roomRef, {
        gameState: nextState,
        status: 'finished',
        players: room.players.map((player) => (
          player.userId === currentPlayer.userId ? { ...player, forfeited: true } : player
        )),
      });
      return nextState;
    }

    nextState.turnSymbol = state.turnSymbol === 'X' ? 'O' : 'X';
    transaction.update(roomRef, { gameState: nextState });
    return nextState;
  });
}

export async function requestTicTacToeRematch(roomId, userId) {
  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'tictactoe' || room.vsBot) throw new Error('This is not a live Tic Tac Toe room');
    if (!room.players.some((player) => player.userId === userId)) throw new Error('You are not in this room');
    if (room.status === 'finished') throw new Error('This room is closed');
    if (!room.gameState?.result) throw new Error('Finish the game before asking to play again.');
    if (room.players.some((player) => player.forfeited)) {
      throw new Error('A new game cannot start because a player left or missed too many turns.');
    }

    const request = room.rematchRequest;
    if (request?.status === 'pending') {
      if (request.requestedBy === userId) return request;
      throw new Error('The other player already asked to play again.');
    }

    const nextRequest = {
      requestedBy: userId,
      requestedAt: Date.now(),
      status: 'pending',
    };
    transaction.update(roomRef, { rematchRequest: nextRequest });
    return nextRequest;
  });
}

export async function respondToTicTacToeRematch(roomId, userId, decision) {
  if (decision !== 'accept' && decision !== 'leave') {
    throw new Error('Choose whether to play again or leave the room');
  }
  const matchId = decision === 'accept' ? doc(collection(db, 'matches')).id : null;
  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'tictactoe' || room.vsBot) throw new Error('This is not a live Tic Tac Toe room');
    if (!room.players.some((player) => player.userId === userId)) throw new Error('You are not in this room');

    const request = room.rematchRequest;
    if (request?.status !== 'pending' || request.requestedBy === userId) {
      throw new Error('There is no request to play again waiting for you.');
    }
    if (!room.gameState?.result) throw new Error('Finish this game before starting another.');

    if (decision === 'leave') {
      transaction.update(roomRef, {
        rematchRequest: { ...request, status: 'declined', respondedBy: userId, respondedAt: Date.now() },
        status: 'finished',
      });
      return null;
    }

    const nextState = {
      board: Array(9).fill(null),
      turnSymbol: 'X',
      result: null,
      revision: (room.gameState.revision || 0) + 1,
      turnExpiresAt: Date.now() + TURN_DURATION_MS,
      timeoutCounts: {},
      forfeitedUserId: null,
      matchId,
    };
    transaction.update(roomRef, {
      gameState: nextState,
      rematchRequest: null,
      status: 'playing',
      players: room.players.map((player) => ({ ...player, forfeited: false })),
    });
    return nextState;
  });
}

export async function saveLudoGameState(roomId, userId, expectedRevision, nextState) {
  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'ludo' || room.vsBot) throw new Error('This is not a live Ludo room');

    const currentState = room.gameState || { turnIndex: 0, revision: 0 };
    if (currentState.finished) throw new Error('This match has already ended');
    if ((currentState.revision || 0) !== expectedRevision) throw new Error('The board changed. Please try your move again.');
    if (room.players[currentState.turnIndex]?.userId !== userId) throw new Error('Wait for your turn');
    if (room.players.length < room.minPlayers) throw new Error('Waiting for another player to join');
    if (currentState.turnExpiresAt && Date.now() >= currentState.turnExpiresAt) {
      throw new Error('Your turn time has expired');
    }

    const completedTurn = currentState.turnIndex !== nextState.turnIndex ||
      (currentState.phase === 'MOVE' && nextState.phase === 'ROLL') ||
      (currentState.phase === 'ROLL' && nextState.phase === 'ROLL');
    const savedState = {
      ...nextState,
      revision: expectedRevision + 1,
      turnExpiresAt: completedTurn || !currentState.turnExpiresAt
        ? Date.now() + TURN_DURATION_MS
        : currentState.turnExpiresAt,
      timeoutCounts: completedTurn
        ? { ...(currentState.timeoutCounts || {}), [userId]: 0 }
        : { ...(currentState.timeoutCounts || {}) },
    };
    transaction.update(roomRef, { gameState: savedState });
    return savedState;
  });
}

export async function initializeLudoGame(roomId, hostUserId, initialState) {
  const matchId = doc(collection(db, 'matches')).id;
  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'ludo' || room.vsBot) throw new Error('This is not a live Ludo room');
    if (room.players[0]?.userId !== hostUserId) throw new Error('Only the room creator can start this match');
    if (room.players.length < room.minPlayers) throw new Error('Waiting for another player to join');
    if (room.gameState?.finished) return room.gameState;
    if (room.gameState?.turnExpiresAt) return room.gameState;

    const state = room.gameState || initialState;
    const nextState = {
      ...state,
      turnExpiresAt: Date.now() + TURN_DURATION_MS,
      timeoutCounts: state.timeoutCounts || {},
      matchId: state.matchId || matchId,
    };
    transaction.update(roomRef, { gameState: nextState });
    return nextState;
  });
}

export async function expireLudoTurn(roomId, expectedRevision) {
  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'ludo' || room.vsBot) throw new Error('This is not a live Ludo room');

    const state = room.gameState;
    if (!state || state.finished || (state.revision || 0) !== expectedRevision) return state || null;
    if (!state.turnExpiresAt || Date.now() < state.turnExpiresAt) return state;

    const currentPlayer = state.players[state.turnIndex];
    if (!currentPlayer) throw new Error('The active player is missing from this room');
    const timeoutCounts = {
      ...(state.timeoutCounts || {}),
      [currentPlayer.userId]: (state.timeoutCounts?.[currentPlayer.userId] || 0) + 1,
    };
    const timedOutCount = timeoutCounts[currentPlayer.userId];
    const nextState = {
      ...state,
      revision: expectedRevision + 1,
      timeoutCounts,
      lastDice: null,
      movable: [],
      phase: 'ROLL',
      log: [`${currentPlayer.username} ran out of time (${timedOutCount}/${MAX_CONSECUTIVE_TURN_TIMEOUTS}).`, ...(state.log || [])].slice(0, 10),
    };

    if (timedOutCount >= MAX_CONSECUTIVE_TURN_TIMEOUTS) {
      currentPlayer.forfeited = true;
      nextState.finished = true;
      nextState.winnerId = state.players.find((player) => player.userId !== currentPlayer.userId)?.userId || null;
      nextState.forfeitedUserId = currentPlayer.userId;
      nextState.phase = 'FINISHED';
      nextState.turnExpiresAt = null;
      nextState.log = [`${currentPlayer.username} missed too many turns and is out of the game.`, ...nextState.log].slice(0, 10);
      transaction.update(roomRef, {
        gameState: nextState,
        status: 'finished',
        players: room.players.map((player) => (
          player.userId === currentPlayer.userId ? { ...player, forfeited: true } : player
        )),
      });
      return nextState;
    }

    nextState.turnIndex = (state.turnIndex + 1) % state.players.length;
    nextState.turnExpiresAt = Date.now() + TURN_DURATION_MS;
    transaction.update(roomRef, { gameState: nextState });
    return nextState;
  });
}

function createForfeitState(room, userId, winnerId) {
  const now = Date.now();
  const state = room.gameState || {};

  if (room.gameType === 'ludo') {
    const colors = room.players.length === 2 ? ['red', 'yellow'] : ['red', 'green', 'yellow', 'blue'];
    const players = state.players || room.players.map((player, index) => ({
      ...player,
      color: colors[index % colors.length],
      tokens: [-1, -1, -1, -1],
      finishedCount: 0,
    }));
    return {
      players: players.map((player) => ({ ...player, forfeited: player.userId === userId })),
      turnIndex: state.turnIndex || 0,
      phase: 'FINISHED',
      lastDice: state.lastDice ?? null,
      movable: [],
      finished: true,
      winnerId,
      forfeitedUserId: userId,
      turnExpiresAt: null,
      timeoutCounts: state.timeoutCounts || {},
      matchId: state.matchId || room.id,
      log: [`${room.players.find((player) => player.userId === userId)?.username || 'A player'} left the game.`, ...(state.log || [])].slice(0, 10),
      revision: (state.revision || 0) + 1,
    };
  }

  if (room.gameType === 'tictactoe') {
    const winnerIndex = room.players.findIndex((player) => player.userId === winnerId);
    return {
      board: state.board || Array(9).fill(null),
      turnSymbol: state.turnSymbol || 'X',
      result: {
        winnerSymbol: winnerIndex === 0 ? 'X' : 'O',
        line: null,
        isDraw: false,
        reason: 'forfeit',
      },
      forfeitedUserId: userId,
      turnExpiresAt: null,
      timeoutCounts: state.timeoutCounts || {},
      matchId: state.matchId || room.id,
      revision: (state.revision || 0) + 1,
    };
  }

  const snakes = state.snakes || room.players.map((player) => ({
    userId: player.userId,
    username: player.username,
    body: [],
    score: 0,
    alive: player.userId === winnerId,
  }));
  return {
    ...state,
    snakes: snakes.map((snake) => ({
      ...snake,
      alive: snake.userId === winnerId,
    })),
    foods: state.foods || [],
    finished: true,
    winnerId,
    forfeitedUserId: userId,
    revision: (state.revision || 0) + 1,
    endsAt: state.endsAt || now,
    matchId: state.matchId || room.id,
  };
}

export async function forfeitRoom(roomId, userId) {
  if (isFirebaseConfigured) {
    return runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const snapshot = await transaction.get(roomRef);
      if (!snapshot.exists()) throw new Error('Room not found');
      const room = { id: snapshot.id, ...snapshot.data() };
      if (!room.players.some((player) => player.userId === userId)) {
        throw new Error('You are not in this room');
      }
      if (
        room.status !== 'playing' ||
        room.players.length < room.minPlayers ||
        room.gameState?.finished ||
        room.gameState?.result
      ) {
        return { didForfeit: false, room, gameState: room.gameState || null };
      }

      const winner = room.players.find((player) => player.userId !== userId);
      if (!winner) return { didForfeit: false, room, gameState: room.gameState || null };
      const gameState = createForfeitState(room, userId, winner.userId);
      const players = room.players.map((player) => (
        player.userId === userId ? { ...player, forfeited: true } : player
      ));
      transaction.update(roomRef, { gameState, status: 'finished', players });
      return {
        didForfeit: true,
        room: { ...room, gameState, status: 'finished', players },
        gameState,
        winnerId: winner.userId,
      };
    });
  }

  const rooms = readLS(LS_KEYS.ROOMS, []);
  const room = rooms.find((item) => item.id === roomId);
  if (!room) throw new Error('Room not found');
  if (!room.players.some((player) => player.userId === userId)) throw new Error('You are not in this room');
  if (
    room.status !== 'playing' ||
    room.players.length < room.minPlayers ||
    room.gameState?.finished ||
    room.gameState?.result
  ) {
    return { didForfeit: false, room, gameState: room.gameState || null };
  }
  const winner = room.players.find((player) => player.userId !== userId);
  if (!winner) return { didForfeit: false, room, gameState: room.gameState || null };
  room.gameState = createForfeitState(room, userId, winner.userId);
  room.status = 'finished';
  room.players = room.players.map((player) => (
    player.userId === userId ? { ...player, forfeited: true } : player
  ));
  writeLS(LS_KEYS.ROOMS, rooms);
  return { didForfeit: true, room, gameState: room.gameState, winnerId: winner.userId };
}

export async function initializeSnakeGame(roomId, hostUserId, initialState) {
  const matchId = doc(collection(db, 'matches')).id;
  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'snake' || room.vsBot) throw new Error('This is not a live Snake room');
    if (room.players[0]?.userId !== hostUserId) throw new Error('Only the room creator can start this match');
    if (room.players.length < room.minPlayers) throw new Error('Waiting for another player to join');
    if (room.gameState) return room.gameState;

    const gameState = { ...initialState, matchId };
    transaction.update(roomRef, { gameState, snakeInputs: {} });
    return gameState;
  });
}

export async function setSnakeDirection(roomId, userId, direction) {
  const validDirections = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
  if (!validDirections.includes(direction)) throw new Error('Invalid snake direction');

  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'snake' || room.vsBot) throw new Error('This is not a live Snake room');
    if (!room.players.some((player) => player.userId === userId)) throw new Error('You are not in this room');
    if (room.gameState?.finished) throw new Error('This match has already ended');

    transaction.update(roomRef, {
      snakeInputs: { ...(room.snakeInputs || {}), [userId]: direction },
    });
  });
}

export async function publishSnakeGameState(roomId, hostUserId, expectedRevision, nextState) {
  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.players[0]?.userId !== hostUserId) throw new Error('Only the room creator can update this match');
    const currentRevision = room.gameState?.revision || 0;
    if (currentRevision !== expectedRevision) throw new Error('The game state changed; reconnect to the room');

    const savedState = { ...nextState, revision: currentRevision + 1 };
    transaction.update(roomRef, { gameState: savedState });
    return savedState;
  });
}

export function subscribeToRoom(roomId, callback) {
  if (isFirebaseConfigured) {
    return onSnapshot(doc(db, 'rooms', roomId), (snap) => {
      if (snap.exists()) callback({ id: snap.id, ...snap.data() });
    });
  }
  const publishRoom = () => {
    const rooms = readLS(LS_KEYS.ROOMS, []);
    const found = rooms.find((r) => r.id === roomId);
    if (found) callback(found);
  };
  publishRoom();
  window.addEventListener('storage', publishRoom);
  return () => window.removeEventListener('storage', publishRoom);
}

export async function settleMatchPayout({ room, userId, didWin, isDraw, summary, matchId: suppliedMatchId }) {
  const matchId = suppliedMatchId || room.gameState?.matchId || room.id;

  if (isFirebaseConfigured) {
    const roomRef = doc(db, 'rooms', room.id);
    const uRef = doc(db, 'users', userId);
    const matchRef = doc(db, 'matches', matchId);
    const transactionRef = doc(db, 'transactions', `${matchId}_${userId}`);
    const settledKey = `${matchId}_${userId}`;
    return runTransaction(db, async (tx) => {
      const [roomSnap, userSnap, matchSnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(uRef),
        tx.get(matchRef),
      ]);
      if (!roomSnap.exists()) throw new Error('Room not found');
      if (!userSnap.exists()) throw new Error('Player profile not found');
      const currentRoom = roomSnap.data();
      const existingSettlement = currentRoom.settledPlayers?.[settledKey];
      if (existingSettlement) {
        return {
          payout: existingSettlement.payout,
          potTotal: existingSettlement.potTotal,
          commission: existingSettlement.commission,
          reward: existingSettlement.reward,
        };
      }
      if (!currentRoom.players.some((player) => player.userId === userId)) {
        throw new Error('You are not a player in this match');
      }
      const suppliedMatchFinished = room.gameState?.matchId === matchId &&
        (room.gameState.finished || room.gameState.result);
      if (
        !currentRoom.vsBot &&
        !(currentRoom.gameState?.finished || currentRoom.gameState?.result || suppliedMatchFinished)
      ) {
        throw new Error('This match has not finished yet');
      }

      const potTotal = currentRoom.entryFee * currentRoom.players.length;
      const commission = isDraw ? 0 : Math.floor(potTotal * 0.1);
      const reward = isDraw ? currentRoom.entryFee : Math.max(0, potTotal - commission);
      const payout = didWin || isDraw ? reward : 0;
      const u = userSnap.data();
      const updatedBal = (u.coinBalance || 0) + payout;
      tx.update(uRef, {
        coinBalance: updatedBal,
        'stats.gamesPlayed': (u.stats?.gamesPlayed || 0) + 1,
        'stats.wins': (u.stats?.wins || 0) + (didWin ? 1 : 0),
        'stats.losses': (u.stats?.losses || 0) + (!didWin && !isDraw ? 1 : 0),
        'stats.draws': (u.stats?.draws || 0) + (isDraw ? 1 : 0),
        'stats.totalCoinsEarned': (u.stats?.totalCoinsEarned || 0) + (didWin ? reward : 0),
      });
      tx.update(roomRef, {
        settledPlayers: {
          ...(currentRoom.settledPlayers || {}),
          [settledKey]: { payout, potTotal, commission, reward, didWin, isDraw },
        },
      });
      if (!matchSnap.exists()) {
        tx.set(matchRef, {
          roomId: currentRoom.id || room.id,
          roomCode: currentRoom.roomCode,
          gameType: currentRoom.gameType,
          entryFee: currentRoom.entryFee,
          potTotal,
          commissionAmount: commission,
          rewardAmount: reward,
          resultSummary: summary,
          players: currentRoom.players.map((player) => ({
            userId: player.userId,
            username: player.username,
            outcome: isDraw ? 'draw' : player.userId === userId ? didWin ? 'win' : 'loss' : didWin ? 'loss' : 'win',
            payout: isDraw
              ? currentRoom.entryFee
              : player.userId === userId
                ? payout
                : didWin ? 0 : reward,
          })),
          endedAt: new Date().toISOString(),
        });
      }
      if (payout > 0) {
        tx.set(transactionRef, {
          userId,
          type: isDraw ? 'GAME_DRAW_REFUND' : 'GAME_WIN',
          direction: 'credit',
          amount: payout,
          balanceAfter: updatedBal,
          description: summary,
          createdAt: new Date().toISOString(),
        });
      }
      return { payout, potTotal, commission, reward };
    });
  }

  // Local Test Mode settlement
  const existingMatch = readLS(LS_KEYS.MATCHES, []).find((match) => (
    match.roomId === room.id && match.matchId === matchId
  ));
  if (existingMatch) {
    const existingPlayer = existingMatch.players.find((player) => player.userId === userId);
    const existingPayout = existingPlayer?.payout || 0;
    return {
      payout: existingPayout,
      potTotal: existingMatch.potTotal,
      commission: existingMatch.commissionAmount,
      reward: existingMatch.rewardAmount,
    };
  }

  const potTotal = room.entryFee * room.players.length;
  const commission = isDraw ? 0 : Math.floor(potTotal * 0.1);
  const reward = isDraw ? room.entryFee : Math.max(0, potTotal - commission);
  const payout = didWin || isDraw ? reward : 0;
  const users = readLS(LS_KEYS.USERS, []);
  const u = users.find((x) => x.id === userId);
  if (u) {
    u.coinBalance += payout;
    u.stats.gamesPlayed += 1;
    if (didWin) {
      u.stats.wins += 1;
      u.stats.totalCoinsEarned += reward;
    } else if (isDraw) {
      u.stats.draws += 1;
    } else {
      u.stats.losses += 1;
    }
    writeLS(LS_KEYS.USERS, users);

    if (payout > 0) {
      const txs = readLS(LS_KEYS.TXS, []);
      txs.unshift({
        id: `tx_${Date.now()}`,
        userId,
        type: isDraw ? 'GAME_DRAW_REFUND' : 'GAME_WIN',
        direction: 'credit',
        amount: payout,
        balanceAfter: u.coinBalance,
        description: summary,
        createdAt: new Date().toISOString(),
      });
      writeLS(LS_KEYS.TXS, txs);
    }
  }

  const matches = readLS(LS_KEYS.MATCHES, []);
  matches.unshift({
    id: `m_${Date.now()}`,
    matchId,
    roomId: room.id,
    roomCode: room.roomCode,
    gameType: room.gameType,
    entryFee: room.entryFee,
    potTotal,
    commissionAmount: commission,
    rewardAmount: reward,
    resultSummary: summary,
    players: room.players.map((p) => ({
      userId: p.userId,
      username: p.username,
      outcome: isDraw ? 'draw' : p.userId === userId ? didWin ? 'win' : 'loss' : didWin ? 'loss' : 'win',
      payout: isDraw
        ? room.entryFee
        : p.userId === userId
          ? payout
          : didWin ? 0 : reward,
    })),
    endedAt: new Date().toISOString(),
  });
  writeLS(LS_KEYS.MATCHES, matches);
  return { payout, potTotal, commission, reward };
}

// --- LEADERBOARD & ADMIN ---
export async function getLeaderboardRankings() {
  let users = [];
  if (isFirebaseConfigured) {
    const snap = await getDocs(collection(db, 'users'));
    users = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } else {
    ensureLocalSeed();
    users = readLS(LS_KEYS.USERS, []);
  }
  return users
    .filter((u) => !u.isBlocked)
    .sort((a, b) => (b.stats?.totalCoinsEarned || 0) - (a.stats?.totalCoinsEarned || 0))
    .slice(0, 50)
    .map((u, idx) => {
      const played = u.stats?.gamesPlayed || 0;
      const wins = u.stats?.wins || 0;
      return {
        rank: idx + 1,
        userId: u.userId,
        username: u.username,
        avatar: u.avatar,
        gamesPlayed: played,
        wins,
        winRate: played > 0 ? Math.round((wins / played) * 100) : 0,
        totalCoinsEarned: u.stats?.totalCoinsEarned || 0,
      };
    });
}

export async function getAdminOverview() {
  if (isFirebaseConfigured) {
    const [uSnap, rSnap, mSnap, tSnap] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'rooms')),
      getDocs(collection(db, 'matches')),
      getDocs(collection(db, 'transactions')),
    ]);
    return {
      users: uSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      rooms: rSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      matches: mSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      transactions: tSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    };
  }
  ensureLocalSeed();
  return {
    users: readLS(LS_KEYS.USERS, []),
    rooms: readLS(LS_KEYS.ROOMS, []),
    matches: readLS(LS_KEYS.MATCHES, []),
    transactions: readLS(LS_KEYS.TXS, []),
  };
}

export async function adminAdjustCoins(targetUid, action, amount, reason) {
  const delta = action === 'credit' ? Number(amount) : -Number(amount);
  if (isFirebaseConfigured) {
    const uRef = doc(db, 'users', targetUid);
    const newBal = await runTransaction(db, async (tx) => {
      const snap = await tx.get(uRef);
      const bal = snap.data().coinBalance || 0;
      if (bal + delta < 0) throw new Error('Insufficient balance for debit');
      tx.update(uRef, { coinBalance: bal + delta });
      return bal + delta;
    });
    await addDoc(collection(db, 'transactions'), {
      userId: targetUid,
      type: action === 'credit' ? 'ADMIN_CREDIT' : 'ADMIN_DEBIT',
      direction: action,
      amount: Number(amount),
      balanceAfter: newBal,
      description: reason || `Admin ${action}`,
      createdAt: new Date().toISOString(),
    });
    return newBal;
  }

  const users = readLS(LS_KEYS.USERS, []);
  const u = users.find((x) => x.id === targetUid);
  if (!u) throw new Error('User not found');
  if (u.coinBalance + delta < 0) throw new Error('Insufficient balance for debit');
  u.coinBalance += delta;
  writeLS(LS_KEYS.USERS, users);
  const txs = readLS(LS_KEYS.TXS, []);
  txs.unshift({
    id: `tx_${Date.now()}`,
    userId: targetUid,
    type: action === 'credit' ? 'ADMIN_CREDIT' : 'ADMIN_DEBIT',
    direction: action,
    amount: Number(amount),
    balanceAfter: u.coinBalance,
    description: reason || `Admin ${action}`,
    createdAt: new Date().toISOString(),
  });
  writeLS(LS_KEYS.TXS, txs);
  return u.coinBalance;
}

export async function adminToggleBlock(targetUid) {
  if (isFirebaseConfigured) {
    const ref = doc(db, 'users', targetUid);
    const snap = await getDoc(ref);
    await updateDoc(ref, { isBlocked: !snap.data().isBlocked });
    return;
  }
  const users = readLS(LS_KEYS.USERS, []);
  const u = users.find((x) => x.id === targetUid);
  if (u) {
    u.isBlocked = !u.isBlocked;
    writeLS(LS_KEYS.USERS, users);
  }
}
