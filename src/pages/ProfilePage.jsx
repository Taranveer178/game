import React, { useState } from 'react';
import { Copy, Gift, KeyRound, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import * as store from '../services/platformStore';
import { auth, isFirebaseConfigured } from '../services/firebase';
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
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const supportsPasswordChange = !isFirebaseConfigured ||
    auth.currentUser?.providerData.some((provider) => provider.providerId === 'password');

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

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    setPasswordMessage('');
    setPasswordError('');
    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setChangingPassword(true);
    try {
      await store.changeUserPassword(passwordForm.current, passwordForm.next);
      setPasswordMessage('Password changed successfully.');
      setPasswordForm({ current: '', next: '', confirm: '' });
    } catch (error) {
      setPasswordError(error.message || 'Unable to change password.');
    } finally {
      setChangingPassword(false);
    }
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

      <section className="glass-card p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold">Change password</h2>
            <p className="text-sm text-slate-500">Choose a new password for your account.</p>
          </div>
        </div>
        {!supportsPasswordChange ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            This account uses Google sign-in. Change its password through your Google account.
          </p>
        ) : (
          <form onSubmit={handlePasswordChange} className="space-y-3">
            {passwordError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{passwordError}</p>}
            {passwordMessage && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{passwordMessage}</p>}
            <div>
              <label htmlFor="current-password" className="mb-1.5 block text-xs font-semibold text-slate-600">Current password</label>
              <input
                id="current-password"
                type="password"
                required
                autoComplete="current-password"
                value={passwordForm.current}
                onChange={(event) => setPasswordForm({ ...passwordForm, current: event.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold text-slate-600">New password</label>
                <input
                  id="new-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={passwordForm.next}
                  onChange={(event) => setPasswordForm({ ...passwordForm, next: event.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
                />
              </div>
              <div>
                <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-semibold text-slate-600">Confirm new password</label>
                <input
                  id="confirm-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={passwordForm.confirm}
                  onChange={(event) => setPasswordForm({ ...passwordForm, confirm: event.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
                />
              </div>
            </div>
            <button type="submit" disabled={changingPassword} className="btn-primary inline-flex items-center gap-2 text-sm">
              <KeyRound className="h-4 w-4" /> {changingPassword ? 'Changing password...' : 'Update password'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
