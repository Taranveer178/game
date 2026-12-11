import React, { useEffect, useState } from 'react';
import { Coins, Gift, ArrowUpRight, ArrowDownLeft, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import * as store from '../services/platformStore';

export default function WalletPage() {
  const { user, refreshUser } = useAuth();
  const [txs, setTxs] = useState([]);
  const [filter, setFilter] = useState('all');
  const [message, setMessage] = useState('');

  const loadTxs = async () => {
    if (!user?.id) return;
    const data = await store.getUserTransactions(user.id);
    setTxs(data);
  };

  useEffect(() => {
    loadTxs();
  }, [user?.id]);

  const claimDaily = async () => {
    try {
      const res = await store.claimDailyReward(user.id);
      await refreshUser();
      await loadTxs();
      setMessage(`Claimed +${res.amount} virtual coins!`);
    } catch (err) {
      setMessage(err.message);
    }
  };

  const canClaimDaily =
    !user?.lastDailyRewardAt || Date.now() - new Date(user.lastDailyRewardAt).getTime() >= 24 * 60 * 60 * 1000;

  const filteredTxs = txs.filter((t) => {
    if (filter === 'all') return true;
    if (filter === 'wins') return t.type === 'GAME_WIN';
    if (filter === 'losses') return t.type === 'ROOM_ENTRY';
    if (filter === 'rewards') return ['WELCOME_BONUS', 'DAILY_REWARD', 'REFERRAL_BONUS'].includes(t.type);
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl">Virtual Coin Wallet</h1>
        <p className="text-sm text-slate-400">Track your virtual coins, daily login streaks, and match transactions.</p>
      </div>

      <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-xs text-cyan-200 flex items-center gap-2.5">
        <Info className="w-4 h-4 shrink-0 text-cyan-400" />
        Coins are strictly virtual for gameplay. No cash redemption, withdrawal, or peer-to-peer transfers exist.
      </div>

      {message && <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-300 text-sm">{message}</div>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-card p-6">
          <p className="text-xs text-slate-400">Available Balance</p>
          <p className="font-display font-bold text-3xl text-amber-300 mt-1 flex items-center gap-2">
            <Coins className="w-7 h-7 text-amber-400" />
            {(user?.coinBalance ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="glass-card p-6">
          <p className="text-xs text-slate-400">Total Earned</p>
          <p className="font-display font-bold text-3xl text-emerald-400 mt-1">
            +{(user?.stats?.totalCoinsEarned ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="glass-card p-6 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Daily Reward</p>
            <p className="font-display font-bold text-lg mt-1">Streak: {user?.dailyStreak ?? 0}d</p>
          </div>
          <button onClick={claimDaily} disabled={!canClaimDaily} className="btn-primary text-xs flex items-center gap-1.5">
            <Gift className="w-4 h-4" /> {canClaimDaily ? 'Claim +100' : 'Claimed'}
          </button>
        </div>
      </div>

      <div className="glass-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display font-bold text-lg">Transaction History</h2>
          <div className="flex gap-2">
            {['all', 'wins', 'losses', 'rewards'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border ${
                  filter === f ? 'bg-violet-600/30 border-violet-500 text-white' : 'bg-white/[0.04] border-white/10 text-slate-400'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {filteredTxs.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">No transactions yet.</p>
        ) : (
          <div className="divide-y divide-white/10">
            {filteredTxs.map((tx) => (
              <div key={tx.id} className="py-3 flex items-center justify-between text-sm">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${tx.direction === 'credit' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                    {tx.direction === 'credit' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                  </div>
                  <div>
                    <p className="font-medium">{tx.description}</p>
                    <p className="text-xs text-slate-500">{tx.type} • {new Date(tx.createdAt).toLocaleString()}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`font-bold ${tx.direction === 'credit' ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {tx.direction === 'credit' ? '+' : '-'}{tx.amount}
                  </p>
                  <p className="text-[11px] text-slate-500">Bal: {tx.balanceAfter}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
