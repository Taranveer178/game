import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Gamepad2, Lock, Mail, ArrowRight, Zap, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login, instantTestPlay, googleLogin, isFirebaseLive, authError } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleTestPlay = async (asAdmin = false) => {
    setError('');
    setLoading(true);
    try {
      await instantTestPlay(asAdmin);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Unable to start test play');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await googleLogin();
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fff9e9] flex items-center justify-center p-4">
      <div className="w-full max-w-md glass-card p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-rose-500 flex items-center justify-center">
            <Gamepad2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-2xl">WePlay</h1>
            <p className="text-xs text-slate-400">
              {isFirebaseLive ? 'Cloudflare + Firebase Live Mode' : 'Instant Test Mode Ready (No Setup Required)'}
            </p>
          </div>
        </div>

        {!isFirebaseLive && (
          <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 space-y-2.5">
            <p className="text-xs text-sky-800">
              Click below to jump straight in and test all games, wallet coins, and rooms immediately:
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleTestPlay(false)}
                className="btn-primary text-xs py-2 flex items-center justify-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" /> Play as Player
              </button>
              <button
                onClick={() => handleTestPlay(true)}
                className="btn-secondary text-xs py-2 flex items-center justify-center gap-1.5 text-amber-300"
              >
                <Shield className="w-3.5 h-3.5" /> Test as Admin
              </button>
            </div>
          </div>
        )}

        {(error || authError) && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error || authError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
              <input
                type={isFirebaseLive ? 'email' : 'text'}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="player@weplay.gg"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border focus:border-rose-400 focus:outline-none text-sm"
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-medium text-slate-400">Password</label>
              <Link to="/forgot-password" className="text-xs text-rose-700 hover:text-rose-900">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border focus:border-rose-400 focus:outline-none text-sm"
              />
            </div>
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2">
            {loading ? 'Signing in...' : 'Sign In'} <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {isFirebaseLive && (
          <button onClick={handleGoogleLogin} disabled={loading} className="btn-secondary w-full text-sm">
            Continue with Google
          </button>
        )}

        <p className="text-center text-sm text-slate-400">
          New player?{' '}
          <Link to="/register" className="text-emerald-700 hover:text-emerald-900 font-semibold">
            Register (+1,000 Coins)
          </Link>
        </p>
        <p className="text-center text-sm text-slate-400">
          Just visiting?{' '}
          <Link to="/guest" className="font-semibold text-emerald-700 hover:text-emerald-900">
            Play as a guest
          </Link>
        </p>
      </div>
    </div>
  );
}
