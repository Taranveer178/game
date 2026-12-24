import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import * as store from '../services/platformStore';
import { useAuth } from '../context/AuthContext';

export default function AdminPage() {
  const { refreshUser } = useAuth();
  const [data, setData] = useState({ users: [], rooms: [], matches: [], transactions: [] });
  const [coinForm, setCoinForm] = useState({ userId: '', action: 'credit', amount: 100, reason: '' });
  const [msg, setMsg] = useState('');

  const load = async () => {
    const res = await store.getAdminOverview();
    setData(res);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCoins = async (e) => {
    e.preventDefault();
    if (!coinForm.userId) return;
    try {
      await store.adminAdjustCoins(coinForm.userId, coinForm.action, coinForm.amount, coinForm.reason);
      await refreshUser();
      await load();
      setMsg('Virtual coin adjustment applied!');
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display font-bold text-2xl flex items-center gap-2 text-amber-300">
        <ShieldCheck className="w-6 h-6" /> Admin Panel
      </h1>
      {msg && <div className="p-3 rounded-xl bg-amber-500/15 text-amber-200 text-sm">{msg}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-4">
          <p className="text-xs text-slate-400">Users</p>
          <p className="font-display font-bold text-2xl">{data.users.length}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs text-slate-400">Rooms</p>
          <p className="font-display font-bold text-2xl">{data.rooms.length}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs text-slate-400">Matches</p>
          <p className="font-display font-bold text-2xl">{data.matches.length}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs text-slate-400">Transactions</p>
          <p className="font-display font-bold text-2xl">{data.transactions.length}</p>
        </div>
      </div>

      <form onSubmit={handleCoins} className="glass-card p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <select
          required
          value={coinForm.userId}
          onChange={(e) => setCoinForm({ ...coinForm, userId: e.target.value })}
          className="!bg-white !text-slate-900 px-3 py-2 rounded-xl border border-slate-300 text-sm"
        >
          <option value="">Select user...</option>
          {data.users.map((u) => (
            <option key={u.id} value={u.id}>{u.username} ({u.coinBalance})</option>
          ))}
        </select>
        <select
          value={coinForm.action}
          onChange={(e) => setCoinForm({ ...coinForm, action: e.target.value })}
          className="!bg-white !text-slate-900 px-3 py-2 rounded-xl border border-slate-300 text-sm"
        >
          <option value="credit">Credit (+)</option>
          <option value="debit">Debit (-)</option>
        </select>
        <input
          type="number"
          min={1}
          value={coinForm.amount}
          onChange={(e) => setCoinForm({ ...coinForm, amount: Number(e.target.value) })}
          className="!bg-white !text-slate-900 px-3 py-2 rounded-xl border border-slate-300 text-sm"
        />
        <input
          type="text"
          value={coinForm.reason}
          onChange={(e) => setCoinForm({ ...coinForm, reason: e.target.value })}
          placeholder="Reason"
          className="!bg-white !text-slate-900 px-3 py-2 rounded-xl border border-slate-300 text-sm placeholder:!text-slate-500"
        />
        <button type="submit" className="btn-primary text-xs py-2.5">Apply</button>
      </form>

      <div className="glass-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Balance</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {data.users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">{u.username} ({u.email})</td>
                <td className="px-4 py-3 capitalize">{u.role}</td>
                <td className="px-4 py-3 text-amber-300 font-bold">{u.coinBalance}</td>
                <td className="px-4 py-3">{u.isBlocked ? 'Blocked' : 'Active'}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={async () => {
                      await store.adminToggleBlock(u.id);
                      load();
                    }}
                    className="btn-secondary text-xs px-3 py-1"
                  >
                    {u.isBlocked ? 'Unblock' : 'Block'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
