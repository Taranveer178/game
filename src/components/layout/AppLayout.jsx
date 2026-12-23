import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Home,
  Gamepad2,
  DoorOpen,
  Wallet,
  Trophy,
  User as UserIcon,
  ShieldCheck,
  Coins,
  LogOut,
  Cloud,
  Cpu,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../common/Avatar';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/games', label: 'Games', icon: Gamepad2 },
  { to: '/rooms', label: 'Rooms', icon: DoorOpen },
  { to: '/wallet', label: 'Wallet', icon: Wallet },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/profile', label: 'Profile', icon: UserIcon },
];

const MOBILE_NAV_ITEMS = NAV_ITEMS.filter((item) =>
  ['/', '/games', '/rooms', '/wallet', '/profile'].includes(item.to)
);

export default function AppLayout() {
  const { user, isFirebaseLive, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#fff9e9] text-slate-900 flex">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-amber-100 bg-white z-30">
        <div className="h-16 px-6 flex items-center gap-3 border-b border-amber-100">
          <div className="w-9 h-9 rounded-xl bg-rose-500 flex items-center justify-center">
            <Gamepad2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-display font-bold text-lg tracking-tight">WePlay</span>
            <p className="text-[10px] uppercase tracking-widest text-emerald-700 font-semibold">Play together</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-amber-100 text-slate-900 border border-amber-300'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-amber-50'
                }`
              }
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </NavLink>
          ))}

          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all mt-4 ${
                  isActive
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : 'text-amber-800 hover:text-amber-900 hover:bg-amber-50'
                }`
              }
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Panel
            </NavLink>
          )}
        </nav>

        <div className="p-4 border-t border-amber-100">
          <div className="glass-card p-3 flex items-center gap-3 mb-3">
            <Avatar src={user?.avatar} alt={user?.username} className="w-9 h-9 rounded-full bg-amber-100" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate">{user?.username}</p>
              <p className="text-xs text-slate-400 truncate">{user?.userId}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            data-room-exit="logout"
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-sm text-rose-700 hover:bg-rose-50 transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 sticky top-0 z-20 border-b border-amber-100 bg-[#fff9e9]/95 px-3 sm:px-4 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <NavLink to="/" className="lg:hidden flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500">
                <Gamepad2 className="h-5 w-5 text-white" />
              </span>
              <span className="font-display font-extrabold">WePlay</span>
            </NavLink>
            <div
              aria-label={isFirebaseLive ? 'Firebase Live' : 'Instant Test Mode (AI Bots)'}
              title={isFirebaseLive ? 'Firebase Live' : 'Instant Test Mode (AI Bots)'}
              className="flex items-center gap-2 text-xs font-medium px-2.5 sm:px-3 py-1 rounded-full bg-white border border-amber-200"
            >
              {isFirebaseLive ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-700 hidden sm:inline">Firebase Live</span>
                </>
              ) : (
                <>
                  <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="text-sky-700 hidden sm:inline">Instant Test Mode (AI Bots)</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <NavLink
              to="/wallet"
              aria-label={`Wallet balance: ${(user?.coinBalance ?? 0).toLocaleString()} coins`}
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-yellow-100 border border-yellow-300 hover:bg-yellow-200 transition"
            >
              <Coins className="w-4 h-4 text-amber-700" />
              <span className="font-bold text-amber-800 text-xs sm:text-sm">
                {(user?.coinBalance ?? 0).toLocaleString()}
              </span>
              <span className="text-[11px] text-amber-800 hidden sm:inline">Coins</span>
            </NavLink>
            <NavLink to="/profile" aria-label="Open profile" className="hidden sm:flex lg:hidden">
              <Avatar src={user?.avatar} alt={user?.username} className="w-8 h-8 rounded-full border border-amber-200" />
            </NavLink>
            <button
              onClick={handleLogout}
              data-room-exit="logout"
              aria-label="Sign out"
              title="Sign out"
              className="lg:hidden rounded-xl border border-rose-200 bg-white p-2 text-rose-700 hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-3 pb-28 sm:p-5 sm:pb-28 lg:p-8 lg:pb-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Primary navigation"
        className="mobile-bottom-nav fixed inset-x-3 z-40 lg:hidden rounded-[1.6rem] border border-amber-200 bg-white p-1.5 shadow-[0_5px_0_rgba(180,83,9,0.12)]"
      >
        <div className="flex items-stretch justify-around gap-1">
          {MOBILE_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex min-w-0 min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[10px] font-semibold transition-all active:scale-95 ${
                  isActive
                      ? 'bg-rose-500 text-white'
                      : 'text-slate-600 hover:bg-amber-50 hover:text-slate-900'
                }`
              }
            >
              <item.icon className="h-5 w-5" strokeWidth={2.2} />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
