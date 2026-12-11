import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import * as store from '../services/platformStore';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const res = await store.sendResetPassword(email);
      setMsg(res);
    } catch (e2) {
      setErr(e2.message || 'Unable to send reset link');
    }
  };

  return (
    <div className="min-h-screen bg-[#070913] flex items-center justify-center p-4">
      <div className="w-full max-w-md glass-card p-8 space-y-4">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>
        <h1 className="font-display font-bold text-2xl">Reset Password</h1>
        {msg && <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-300 text-sm">{msg}</div>}
        {err && <div className="p-3 rounded-xl bg-rose-500/15 text-rose-300 text-sm">{err}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm"
            />
          </div>
          <button type="submit" className="btn-primary w-full">Send Reset Email</button>
        </form>
      </div>
    </div>
  );
}
