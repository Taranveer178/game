import React, { useState } from 'react';
import { Copy, Gift, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import * as store from '../services/platformStore';
import Avatar from '../components/common/Avatar';

const AVATARS = [
  '/avatars/neon-orbit.svg',
  '/avatars/violet-fox.svg',
  '/avatars/cyan-owl.svg',
  '/avatars/gold-robot.svg',
];

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [username, setUsername] = useState(user?.username || '');
  const [avatar, setAvatar] = useState(user?.avatar || AVATARS[0]);
  const [message, setMessage] = useState('');
  const [referralMessage, setReferralMessage] = useState('');

  const referralLink = user?.referralCode
    ? `${window.location.origin}/register?ref=${encodeURIComponent(user.referralCode)}`
    : '';

  const copyReferralLink = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setReferralMessage('Referral link copied!');
    } catch {
      setReferralMessage('Could not copy the link. Copy it from the field above.');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    await store.updateUserProfile(user.id, { username, avatar });
    await refreshUser();
    setMessage('Profile saved!');
  };

  const played = user?.stats?.gamesPlayed || 0;
  const wins = user?.stats?.wins || 0;

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="font-display font-bold text-2xl">Player Profile</h1>
      {message && <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-300 text-sm">{message}</div>}

      <div className="glass-card p-6 flex items-center gap-5">
        <Avatar src={avatar || user?.avatar} alt={user?.username} className="w-20 h-20 rounded-2xl bg-amber-100" />
        <div>
          <h2 className="font-display font-bold text-xl">{user?.username}</h2>
          <p className="text-xs text-slate-400">{user?.email}</p>
          <p className="text-xs font-mono text-cyan-400 mt-1">ID: {user?.userId} • Ref: {user?.referralCode}</p>
        </div>
      </div>

      <section className="glass-card p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-300 flex items-center justify-center">
            <Gift className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-lg">Invite a friend</h2>
            <p className="text-sm text-slate-400">You both get 500 coins when they join with your link.</p>
          </div>
        </div>
        <div>
          <label htmlFor="referral-link" className="block text-xs text-slate-400 mb-1.5">Your referral link</label>
          <div className="flex gap-2">
            <input
              id="referral-link"
              type="text"
              readOnly
              value={referralLink}
              className="min-w-0 flex-1 px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-xs"
            />
            <button type="button" onClick={copyReferralLink} className="btn-secondary flex items-center gap-2 text-sm">
              <Copy className="w-4 h-4" /> Copy
            </button>
          </div>
          {referralMessage && <p role="status" className="text-xs text-cyan-300 mt-2">{referralMessage}</p>}
        </div>
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="glass-card p-4">
          <p className="text-xs text-slate-400">Games</p>
          <p className="font-display font-bold text-2xl mt-1">{played}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs text-slate-400">Wins</p>
          <p className="font-display font-bold text-2xl text-emerald-400 mt-1">{wins}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs text-slate-400">Win Rate</p>
          <p className="font-display font-bold text-2xl text-cyan-400 mt-1">{played ? Math.round((wins / played) * 100) : 0}%</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs text-slate-400">Coins Earned</p>
          <p className="font-display font-bold text-2xl text-amber-300 mt-1">{(user?.stats?.totalCoinsEarned || 0).toLocaleString()}</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="glass-card p-6 space-y-4">
        <h3 className="font-display font-bold text-lg">Edit Profile</h3>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm"
        />
        <div className="flex gap-3">
          {AVATARS.map((url) => (
            <button
              type="button"
              key={url}
              onClick={() => setAvatar(url)}
              className={`p-1 rounded-xl border ${avatar === url ? 'border-violet-500' : 'border-white/10'}`}
            >
              <Avatar src={url} alt="Avatar option" className="w-10 h-10 rounded-lg" />
            </button>
          ))}
        </div>
        <button type="submit" className="btn-primary flex items-center gap-2 text-sm">
          <Save className="w-4 h-4" /> Save Profile
        </button>
      </form>
    </div>
  );
}
