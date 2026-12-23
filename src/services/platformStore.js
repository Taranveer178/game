import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  sendPasswordResetEmail,
  signOut,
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

const LS_KEYS = {
  USERS: 'nx_cf_users',
  CURRENT_UID: 'nx_cf_current_uid',
  ROOMS: 'nx_cf_rooms',
  TXS: 'nx_cf_txs',
  MATCHES: 'nx_cf_matches',
  GAMES: 'nx_cf_games',
};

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
    description: 'Fast-paced 2-player tactical duels with instant rematch and automatic draw refunds.',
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
      userId: 'NXG-ADMIN1',
      username: 'NexusAdmin',
      email: 'admin@nexusplay.local',
      password: 'Admin@123',
      role: 'admin',
      isBlocked: false,
      coinBalance: 5000,
      referralCode: 'NX-ADMIN1',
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
    const snap = await getDoc(doc(db, 'users', fbUser.uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  }
  ensureLocalSeed();
  const uid = localStorage.getItem(LS_KEYS.CURRENT_UID);
  if (!uid) return null;
  const users = readLS(LS_KEYS.USERS, []);
  return users.find((u) => u.id === uid) || null;
}

async function applyReferralReward(code) {
  if (!code) return;

  try {
    const applyReferral = httpsCallable(functions, 'applyReferral');
    await applyReferral({ code });
  } catch (error) {
    console.error('Unable to apply referral rewards:', error);
    const reason = error.code === 'functions/not-found'
      ? 'The referral function is not deployed yet. Deploy Firebase Functions and try again.'
      : error.message || 'Please try again later.';
    throw new Error(`Your account was created, but its referral reward could not be applied. ${reason}`);
  }
}

export async function registerUser({ username, email, password, referralCode }) {
  if (isFirebaseConfigured) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const profile = {
      userId: `NXG-${randCode(6)}`,
      username: username.trim(),
      email: email.toLowerCase().trim(),
      role: 'user',
      isBlocked: false,
      coinBalance: 1000,
      referralCode: `NX-${randCode(6)}`,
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
      description: 'Welcome bonus for joining NexusPlay',
      createdAt: new Date().toISOString(),
    });
    await applyReferralReward(profile.referredByCode);
    return getCurrentUser();
  }

  ensureLocalSeed();
  const users = readLS(LS_KEYS.USERS, []);
  if (users.some((u) => u.email === email.toLowerCase().trim() || u.username === username.trim())) {
    throw new Error('Username or email is already registered');
  }
  const newUser = {
    id: `local_${Date.now()}`,
    userId: `NXG-${randCode(6)}`,
    username: username.trim(),
    email: email.toLowerCase().trim(),
    password,
    role: 'user',
    isBlocked: false,
    coinBalance: 1000,
    referralCode: `NX-${randCode(6)}`,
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
    description: 'Welcome bonus for joining NexusPlay',
    createdAt: new Date().toISOString(),
  });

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
    }
  }

  users.push(newUser);
  writeLS(LS_KEYS.USERS, users);
  writeLS(LS_KEYS.TXS, txs);
  localStorage.setItem(LS_KEYS.CURRENT_UID, newUser.id);
  return newUser;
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
    demo = await registerUser({
      username: `Player_${randCode(3)}`,
      email: 'player@nexusplay.local',
      password: 'Password123',
    });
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
      userId: `NXG-${randCode(6)}`,
      username: cred.user.displayName || `Player_${randCode(4)}`,
      email: cred.user.email,
      role: 'user',
      isBlocked: false,
      coinBalance: 1000,
      referralCode: `NX-${randCode(6)}`,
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
      description: 'Welcome bonus for joining NexusPlay',
      createdAt: new Date().toISOString(),
    });
    await batch.commit();
    await applyReferralReward(profile.referredByCode);
    return getCurrentUser();
  }
  const profile = { id: snap.id, ...snap.data() };
  if (profile.isBlocked) {
    await signOut(auth);
    throw new Error('Your account has been suspended');
  }
  return profile;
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
    await signOut(auth);
  } else {
    localStorage.removeItem(LS_KEYS.CURRENT_UID);
  }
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
  if (user.coinBalance < entryFee) {
    throw new Error(`You need ${entryFee} coins to enter this room`);
  }

  const roomCode = randCode(6);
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
  if (u && entryFee > 0) {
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
  let room = null;
  if (isFirebaseConfigured) {
    const byId = await getDoc(doc(db, 'rooms', idOrCode));
    if (byId.exists()) {
      room = { id: byId.id, ...byId.data() };
    } else {
      const q = query(collection(db, 'rooms'), where('roomCode', '==', idOrCode.trim().toUpperCase()));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const d = snap.docs[0];
        room = { id: d.id, ...d.data() };
      }
    }
  } else {
    const rooms = readLS(LS_KEYS.ROOMS, []);
    room = rooms.find((r) => r.id === idOrCode || r.roomCode === idOrCode.trim().toUpperCase()) || null;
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
  if (user.coinBalance < room.entryFee) throw new Error(`Need ${room.entryFee} coins to join`);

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
  if (u) {
    u.coinBalance -= room.entryFee;
    writeLS(LS_KEYS.USERS, users);
  }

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

    const state = room.gameState || {
      board: Array(9).fill(null),
      turnSymbol: 'X',
      result: null,
      revision: 0,
    };
    if (state.result) throw new Error('This match has already ended');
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
    };
    transaction.update(roomRef, { gameState: nextState });
    return nextState;
  });
}

export async function resetTicTacToeGame(roomId, userId) {
  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'tictactoe' || room.vsBot) throw new Error('This is not a live Tic Tac Toe room');
    if (!room.players.some((player) => player.userId === userId)) throw new Error('You are not in this room');
    if (!room.gameState?.result) return room.gameState || null;

    const nextState = {
      board: Array(9).fill(null),
      turnSymbol: 'X',
      result: null,
      revision: (room.gameState.revision || 0) + 1,
    };
    transaction.update(roomRef, { gameState: nextState });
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
    if ((currentState.revision || 0) !== expectedRevision) throw new Error('The board changed. Please try your move again.');
    if (room.players[currentState.turnIndex]?.userId !== userId) throw new Error('Wait for your turn');
    if (room.players.length < room.minPlayers) throw new Error('Waiting for another player to join');

    const savedState = { ...nextState, revision: expectedRevision + 1 };
    transaction.update(roomRef, { gameState: savedState });
    return savedState;
  });
}

export async function initializeSnakeGame(roomId, hostUserId, initialState) {
  return runTransaction(db, async (transaction) => {
    const roomRef = doc(db, 'rooms', roomId);
    const snapshot = await transaction.get(roomRef);
    if (!snapshot.exists()) throw new Error('Room not found');
    const room = snapshot.data();
    if (room.gameType !== 'snake' || room.vsBot) throw new Error('This is not a live Snake room');
    if (room.players[0]?.userId !== hostUserId) throw new Error('Only the room creator can start this match');
    if (room.players.length < room.minPlayers) throw new Error('Waiting for another player to join');
    if (room.gameState) return room.gameState;

    transaction.update(roomRef, { gameState: initialState, snakeInputs: {} });
    return initialState;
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
  const rooms = readLS(LS_KEYS.ROOMS, []);
  const found = rooms.find((r) => r.id === roomId);
  if (found) callback(found);
  return () => {};
}

export async function settleMatchPayout({ room, userId, didWin, isDraw, summary }) {
  const potTotal = room.entryFee * room.players.length;
  const commission = isDraw ? 0 : Math.floor(potTotal * 0.1);
  const reward = isDraw ? room.entryFee : Math.max(0, potTotal - commission);
  const payout = didWin || isDraw ? reward : 0;

  if (isFirebaseConfigured) {
    const uRef = doc(db, 'users', userId);
    const newBal = await runTransaction(db, async (tx) => {
      const snap = await tx.get(uRef);
      const u = snap.data();
      const updatedBal = (u.coinBalance || 0) + payout;
      tx.update(uRef, {
        coinBalance: updatedBal,
        'stats.gamesPlayed': (u.stats?.gamesPlayed || 0) + 1,
        'stats.wins': (u.stats?.wins || 0) + (didWin ? 1 : 0),
        'stats.losses': (u.stats?.losses || 0) + (!didWin && !isDraw ? 1 : 0),
        'stats.draws': (u.stats?.draws || 0) + (isDraw ? 1 : 0),
        'stats.totalCoinsEarned': (u.stats?.totalCoinsEarned || 0) + (didWin ? reward : 0),
      });
      return updatedBal;
    });
    if (payout > 0) {
      await addDoc(collection(db, 'transactions'), {
        userId,
        type: isDraw ? 'GAME_DRAW_REFUND' : 'GAME_WIN',
        direction: 'credit',
        amount: payout,
        balanceAfter: newBal,
        description: summary,
        createdAt: new Date().toISOString(),
      });
    }
    await addDoc(collection(db, 'matches'), {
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
        outcome: p.userId === userId ? (isDraw ? 'draw' : didWin ? 'win' : 'loss') : didWin ? 'loss' : 'win',
        payout: p.userId === userId ? payout : 0,
      })),
      endedAt: new Date().toISOString(),
    });
    return { payout, potTotal, commission, reward };
  }

  // Local Test Mode settlement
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
      outcome: p.userId === userId ? (isDraw ? 'draw' : didWin ? 'win' : 'loss') : didWin ? 'loss' : 'win',
      payout: p.userId === userId ? payout : 0,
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
