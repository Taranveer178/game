import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Coins, Gift, Trophy, Zap, Copy, Check, Users, ArrowRight, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import * as store from '../services/platformStore';
import GameThumbnail from '../components/common/GameThumbnail';
import RoomEntryConfirmation from '../components/common/RoomEntryConfirmation';

export default function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [rooms, setRooms] = useState([]);
  const [matches, setMatches] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState('');
  const [pendingEntry, setPendingEntry] = useState(null);
  const [processingEntry, setProcessingEntry] = useState(false);
  const [referralNotice, setReferralNotice] = useState(location.state?.referralNotice || '');

  const loadData = async () => {
    const [r, m, l] = await Promise.all([
      store.listPublicRooms(),
      store.getUserMatches(user.id),
      store.getLeaderboardRankings(),
    ]);
    setRooms(r.slice(0, 5));
    setMatches(m.slice(0, 5));
    setLeaderboard(l.slice(0, 5));
  };

  useEffect(() => {
    if (user?.id) loadData();
  }, [user?.id]);

  const handleDaily = async () => {
    try {
      const res = await store.claimDailyReward(user.id);
      await refreshUser();
      setToast(`Claimed +${res.amount} virtual coins! (Day ${res.streak} streak)`);
    } catch (err) {
      setToast(err.message);
    }
  };

  const handleCreateLiveRoom = async (gameType) => {
    try {
      const room = await store.createOrJoinRoom({
        gameType,
        tier: 'Classic',
        entryFee: 100,
        maxPlayers: gameType === 'tictactoe' ? 2 : 4,
        user,
        vsBot: false,
      });
      await refreshUser();
      navigate(`/rooms/${room.id}`);
    } catch (err) {
      setToast(err.message);
    }
  };

  const confirmEntry = async () => {
    if (!pendingEntry) return;
    setProcessingEntry(true);
    await handleCreateLiveRoom(pendingEntry.gameType);
    setProcessingEntry(false);
    setPendingEntry(null);
  };

  const canClaimDaily =
    !user?.lastDailyRewardAt || Date.now() - new Date(user.lastDailyRewardAt).getTime() >= 24 * 60 * 60 * 1000;

  return (
    <div className="space-y-8">
      <RoomEntryConfirmation
        entry={pendingEntry}
        balance={user?.coinBalance}
        processing={processingEntry}
        onCancel={() => setPendingEntry(null)}
        onProceed={confirmEntry}
      />
      {referralNotice && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          <span>{referralNotice}</span>
          <button onClick={() => setReferralNotice('')} className="shrink-0 text-xs underline">Dismiss</button>
        </div>
      )}
      {toast && (
        <div className="p-3.5 rounded-xl bg-violet-50 border border-violet-200 text-sm text-violet-900 flex justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast('')} className="text-xs underline">Dismiss</button>
        </div>
      )}

      <section className="relative overflow-hidden rounded-[2rem] border border-amber-200 bg-white shadow-[0_7px_0_rgba(180,83,9,0.08)]">
        <div className="absolute inset-y-0 right-0 hidden w-[44%] bg-amber-100 lg:block">
          <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full border-[28px] border-amber-200" />
          <div className="absolute bottom-5 right-7 grid grid-cols-2 gap-3 rotate-[-3deg]">
            {store.DEFAULT_GAMES.filter((game) => !game.isComingSoon).slice(0, 4).map((game, index) => (
              <div key={game.slug} className={`${index % 2 ? 'mt-5' : ''} h-24 w-24 rotate-[3deg] overflow-hidden rounded-2xl border-4 border-white shadow-lg`}>
                <GameThumbnail slug={game.slug} className="h-full w-full" />
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 max-w-2xl px-5 py-7 sm:px-8 sm:py-9 lg:w-[58%] lg:px-10 lg:py-10">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
            <Zap className="h-3.5 w-3.5" /> Hey, {user?.username}!
          </span>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-rose-600">Welcome to WePlay</p>
          <h1 className="max-w-xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            Your next game night <span className="text-rose-600">starts here.</span>
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-600 sm:text-base">
            Challenge friends, play against AI, and turn every win into a legendary streak.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/games" className="btn-primary inline-flex items-center gap-2 px-5 text-sm">
              Play Now <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/rooms" className="btn-secondary inline-flex items-center gap-2 text-sm">
              <Users className="h-4 w-4" /> Browse Rooms
            </Link>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-card flex items-center justify-between p-4 sm:p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Coin balance</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-amber-700">{(user?.coinBalance ?? 0).toLocaleString()}</p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-yellow-300 bg-yellow-100">
            <Coins className="h-6 w-6 text-amber-700" />
          </div>
        </div>
        <div className="glass-card flex items-center justify-between p-4 sm:p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Win rate</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-rose-600">
              {user?.stats?.gamesPlayed ? Math.round(((user?.stats?.wins ?? 0) / user.stats.gamesPlayed) * 100) : 0}%
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50">
            <Target className="h-6 w-6 text-rose-600" />
          </div>
        </div>
        <div className="glass-card flex items-center justify-between p-4 sm:p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Daily streak</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-emerald-700">{user?.dailyStreak || 0} days</p>
          </div>
          <button
            onClick={handleDaily}
            disabled={!canClaimDaily}
            className="flex h-12 min-w-12 items-center justify-center rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-3 text-white disabled:cursor-not-allowed disabled:opacity-50"
            title={canClaimDaily ? 'Claim 100 coins' : 'Reward claimed'}
          >
            {canClaimDaily ? <Gift className="h-5 w-5" /> : <Check className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Featured Games */}
      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700">Choose a mode</p>
            <h2 className="mt-1 font-display text-xl font-extrabold sm:text-2xl">Featured Games</h2>
          </div>
          <Link to="/games" className="inline-flex items-center gap-1 text-xs font-bold text-rose-700">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {store.DEFAULT_GAMES.map((game) => (
            <div key={game.slug} className="glass-card flex flex-col rounded-2xl p-3 group sm:p-4">
              <GameThumbnail slug={game.slug} className="mb-3 h-28 sm:mb-4 sm:h-32" />
              <h3 className="mb-1 font-display text-sm font-bold leading-tight sm:text-base">{game.name}</h3>
              <p className="mb-3 flex-1 text-[10px] text-slate-400 sm:mb-4 sm:text-xs">{game.tagline}</p>
              {game.isComingSoon ? (
                <button disabled className="btn-secondary w-full px-2 py-2 text-[10px] opacity-60 cursor-not-allowed sm:text-xs">
                Coming Soon
                </button>
              ) : (
                <button
                  onClick={() => setPendingEntry({
                    gameType: game.slug,
                    gameName: `${game.name} (Classic live room)`,
                    entryFee: 100,
                  })}
                  className="btn-primary flex min-h-10 w-full items-center justify-center gap-1 px-2 py-2 text-[10px] sm:gap-1.5 sm:text-xs"
                >
                  <Users className="h-3.5 w-3.5 shrink-0" /> Create Room
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <div className="glass-card p-5">
            <h2 className="font-display font-bold text-lg mb-4">Recent Matches</h2>
            {matches.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">No matches played yet. Click Play Now above!</p>
            ) : (
              <div className="space-y-2.5">
                {matches.map((m) => (
                  <div key={m.id} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/10 text-sm">
                    <div>
                      <p className="font-semibold capitalize">{m.gameType} ({m.roomCode})</p>
                      <p className="text-xs text-slate-400">{m.resultSummary}</p>
                    </div>
                    <span className="text-xs font-bold text-amber-300">Pot: {m.potTotal}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <h2 className="font-display font-bold text-lg">Leaderboard</h2>
              </div>
              <Link to="/leaderboard" className="text-xs text-violet-400">Full Table</Link>
            </div>
            <div className="space-y-2">
              {leaderboard.map((r) => (
                <div key={r.userId} className="flex items-center justify-between p-2 rounded-xl bg-white/[0.03]">
                  <span className="text-sm font-semibold">#{r.rank} {r.username}</span>
                  <span className="text-xs font-bold text-amber-300">{r.totalCoinsEarned.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card p-5 bg-sky-50 border-sky-200">
            <div className="flex items-center gap-2 mb-2">
              <Users className="w-5 h-5 text-sky-700" />
              <h2 className="font-display font-bold text-lg">Referral Code</h2>
            </div>
            <div className="flex items-center gap-2 mt-3">
              <div className="flex-1 px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 font-mono text-sm text-sky-800">
                {user?.referralCode}
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/register?ref=${user?.referralCode}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="btn-primary text-xs px-3 py-2.5 flex items-center gap-1"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
