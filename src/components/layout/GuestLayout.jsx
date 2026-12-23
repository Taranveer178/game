import React, { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { Gamepad2, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../common/Avatar';

export default function GuestLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  const handleLogout = async () => {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await logout();
      navigate('/');
    } catch (error) {
      setLogoutError(error.message || 'Unable to leave guest mode. Please try again.');
      setLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fff9e9] text-slate-900">
      {confirmLogout && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/55 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="guest-exit-title"
            className="glass-card w-full max-w-sm space-y-5 border-2 border-rose-200 p-6"
          >
            <div>
              <h2 id="guest-exit-title" className="font-display text-xl font-bold">Leave guest play?</h2>
              <p className="mt-2 text-sm text-slate-600">Your temporary guest session will end. No account or game history is saved.</p>
            </div>
            {logoutError && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{logoutError}</p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setConfirmLogout(false);
                  setLogoutError('');
                }}
                disabled={loggingOut}
                className="btn-secondary text-sm"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-xl border-b-4 border-rose-800 bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {loggingOut ? 'Leaving...' : 'Leave guest play'}
              </button>
            </div>
          </div>
        </div>
      )}
      <header className="border-b border-amber-100 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/guest/rooms" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500">
              <Gamepad2 className="h-5 w-5 text-white" />
            </span>
            <span>
              <span className="block font-display font-extrabold">WePlay</span>
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-emerald-700">Guest play</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <Avatar src={user?.avatar} alt="" className="h-8 w-8 rounded-full bg-amber-100" />
              <span className="max-w-32 truncate text-sm font-semibold">{user?.username}</span>
            </div>
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              data-room-exit="logout"
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Leave</span>
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
