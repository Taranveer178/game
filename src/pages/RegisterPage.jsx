import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Gamepad2, Mail, Lock, User, Gift, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register, googleLogin, isFirebaseLive } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(searchParams.get('ref') || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await register({ username, email, password, referralCode });
      navigate('/dashboard', { state: { referralNotice: result.referralNotice } });
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await googleLogin(referralCode);
      navigate('/dashboard', { state: { referralNotice: result.referralNotice } });
    } catch (err) {
      setError(err.message || 'Google sign-up failed');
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
            <h1 className="font-display font-bold text-2xl">Create Account</h1>
            <p className="text-xs text-emerald-700">Receive 1,000 free welcome coins</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              type="text"
              required
              minLength={3}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm"
            />
          </div>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm"
            />
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm"
            />
          </div>
          <div className="relative">
            <Gift className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              placeholder="Referral Code (Optional)"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm uppercase"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2">
            {loading ? 'Creating...' : 'Claim 1,000 Coins & Play'} <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {isFirebaseLive && (
          <button onClick={handleGoogleRegister} disabled={loading} className="btn-secondary w-full text-sm">
            Continue with Google
          </button>
        )}

        <p className="text-center text-sm text-slate-400">
          Already registered?{' '}
          <Link to="/login" className="text-rose-700 font-semibold">
            Sign in
          </Link>
        </p>
        <p className="text-center text-sm text-slate-400">
          Not ready to sign up?{' '}
          <Link to="/guest" className="text-emerald-700 font-semibold hover:text-emerald-900">
            Continue as guest
          </Link>
        </p>
      </div>
    </div>
  );
}
