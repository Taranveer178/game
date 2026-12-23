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
      navigate('/');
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
      navigate('/');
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
      navigate('/');
    } catch (err) {
      setError(err.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070913] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-violet-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="w-full max-w-md glass-card p-8 relative z-10 shadow-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center shadow-neon">
            <Gamepad2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-display font-bold text-2xl">NexusPlay Arena</h1>
            <p className="text-xs text-slate-400">
              {isFirebaseLive ? 'Cloudflare + Firebase Live Mode' : 'Instant Test Mode Ready (No Setup Required)'}
            </p>
          </div>
        </div>

        {!isFirebaseLive && (
          <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 space-y-2.5">
            <p className="text-xs text-cyan-200">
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
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm">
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
                placeholder="player@nexusplay.gg"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 focus:border-violet-500 focus:outline-none text-sm"
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-medium text-slate-400">Password</label>
              <Link to="/forgot-password" className="text-xs text-violet-400 hover:text-violet-300">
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
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 focus:border-violet-500 focus:outline-none text-sm"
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
          <Link to="/register" className="text-cyan-400 hover:text-cyan-300 font-semibold">
            Register (+1,000 Coins)
          </Link>
        </p>
      </div>
    </div>
  );
}
