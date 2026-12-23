import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Gamepad2, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function GuestEntryPage() {
  const { user, startGuestSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState(user?.isGuest ? user.username : '');
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (user?.isGuest && !username) setUsername(user.username);
  }, [user, username]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setStarting(true);
    try {
      await startGuestSession(username);
      navigate(`/guest/rooms${location.search}`);
    } catch (startError) {
      setError(startError.message || 'Unable to start guest play');
      setStarting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fff9e9] p-4">
      <div className="glass-card w-full max-w-md space-y-5 p-6 sm:p-8">
        <Link to="/" className="inline-flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500">
            <Gamepad2 className="h-6 w-6 text-white" />
          </span>
          <span className="font-display text-2xl font-extrabold">Play as a guest</span>
        </Link>
        <p className="text-sm leading-relaxed text-slate-600">
          Choose a name and jump into a free room. No signup, wallet, coins, or match history.
        </p>
        {user && !user.isGuest && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            You will be signed out of your account for this temporary guest session. Your account remains unchanged.
          </p>
        )}
        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="guest-name" className="mb-1.5 block text-xs font-semibold text-slate-600">Name shown to other players</label>
            <div className="relative">
              <UserRound className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
              <input
                id="guest-name"
                type="text"
                required
                minLength={2}
                maxLength={20}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Your player name"
                className="w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm"
              />
            </div>
          </div>
          <button type="submit" disabled={starting} className="btn-primary flex w-full items-center justify-center gap-2">
            {starting ? 'Starting guest play...' : 'Continue'} <ArrowRight className="h-4 w-4" />
          </button>
        </form>
        <p className="text-center text-xs text-slate-500">
          Want a saved wallet and player profile? <Link to="/register" className="font-semibold text-rose-700">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
