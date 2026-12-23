import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Coins, Gift, Flame, Trophy, Zap, Copy, Check, Users, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import * as store from '../services/platformStore';
import GameThumbnail from '../components/common/GameThumbnail';
import RoomEntryConfirmation from '../components/common/RoomEntryConfirmation';

export default function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [matches, setMatches] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState('');
  const [pendingEntry, setPendingEntry] = useState(null);
  const [processingEntry, setProcessingEntry] = useState(false);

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
      {toast && (
        <div className="p-3.5 rounded-xl bg-violet-500/20 border border-violet-500/40 text-sm text-violet-100 flex justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast('')} className="text-xs underline">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card p-6 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute -right-12 -top-12 w-56 h-56 bg-violet-600/20 rounded-full blur-3xl pointer-events-none" />
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1 rounded-full mb-3">
              <Zap className="w-3.5 h-3.5" /> Welcome back, {user?.username}
            </span>
            <h1 className="font-display font-bold text-2xl sm:text-3xl mb-2">
              Play, Compete & Win Virtual Coins
            </h1>
            <p className="text-sm text-slate-400 max-w-lg">
              Create a live room and invite a friend to play, or choose an AI match from the games page.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/games" className="btn-primary inline-flex items-center gap-2 text-sm">
              Play Now <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/rooms" className="btn-secondary text-sm">Browse Rooms</Link>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-1 gap-4">
          <div className="glass-card p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400">Virtual Coin Balance</p>
              <p className="font-display font-bold text-3xl text-amber-300 mt-1">
                {(user?.coinBalance ?? 0).toLocaleString()}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Wins: {user?.stats?.wins ?? 0} / {user?.stats?.gamesPlayed ?? 0} games
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Coins className="w-6 h-6 text-amber-400" />
            </div>
          </div>

          <div className="glass-card p-5 flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-emerald-400" />
                <p className="text-sm font-semibold">Daily Login Reward</p>
              </div>
              <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-orange-400" /> Streak: {user?.dailyStreak || 0} day(s)
              </p>
            </div>
            <button onClick={handleDaily} disabled={!canClaimDaily} className="btn-primary text-xs px-3.5 py-2">
              {canClaimDaily ? 'Claim +100' : 'Claimed'}
            </button>
          </div>
        </div>
      </div>

      {/* Featured Games */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-bold text-xl">Featured Games</h2>
          <Link to="/games" className="text-xs text-violet-400 font-semibold">View All →</Link>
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

          <div className="glass-card p-5 bg-gradient-to-br from-violet-600/15 to-cyan-600/10 border-violet-500/30">
            <div className="flex items-center gap-2 mb-2">
              <Users className="w-5 h-5 text-cyan-400" />
              <h2 className="font-display font-bold text-lg">Referral Code</h2>
            </div>
            <div className="flex items-center gap-2 mt-3">
              <div className="flex-1 px-3 py-2 rounded-xl bg-black/40 border border-white/10 font-mono text-sm text-cyan-300">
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
