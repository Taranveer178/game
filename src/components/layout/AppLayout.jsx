import React, { useState } from 'react';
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
  Menu,
  X,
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
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100 flex">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-white/10 bg-[#0b0f20]/90 backdrop-blur-xl z-30">
        <div className="h-16 px-6 flex items-center gap-3 border-b border-white/10">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center shadow-neon">
            <Gamepad2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-display font-bold text-lg tracking-tight bg-gradient-to-r from-white to-violet-300 bg-clip-text text-transparent">
              NexusPlay
            </span>
            <p className="text-[10px] uppercase tracking-widest text-cyan-400 font-semibold">Cloudflare + Firebase</p>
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
                    ? 'bg-gradient-to-r from-violet-600/30 to-blue-600/20 text-white border border-violet-500/40 shadow-neon'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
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
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-amber-400/80 hover:text-amber-300 hover:bg-amber-500/10'
                }`
              }
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Panel
            </NavLink>
          )}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="glass-card p-3 flex items-center gap-3 mb-3">
            <Avatar src={user?.avatar} alt={user?.username} className="w-9 h-9 rounded-full bg-slate-800" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate">{user?.username}</p>
              <p className="text-xs text-slate-400 truncate">{user?.userId}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-sm text-rose-400 hover:bg-rose-500/10 transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 bg-[#0b0f20] border-r border-white/10 flex flex-col p-4 z-10">
            <div className="flex items-center justify-between mb-6">
              <span className="font-display font-bold text-lg">NexusPlay</span>
              <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="space-y-1.5 flex-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium ${
                      isActive ? 'bg-violet-600/30 text-white border border-violet-500/40' : 'text-slate-400'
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
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-amber-400"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Admin Panel
                </NavLink>
              )}
            </nav>
            <button onClick={handleLogout} className="btn-secondary text-rose-400 w-full mt-4">
              Sign Out
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 sticky top-0 z-20 border-b border-white/10 bg-[#070913]/80 backdrop-blur-xl px-3 sm:px-4 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl bg-white/[0.05] border border-white/10"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div
              aria-label={isFirebaseLive ? 'Firebase Live' : 'Instant Test Mode (AI Bots)'}
              title={isFirebaseLive ? 'Firebase Live' : 'Instant Test Mode (AI Bots)'}
              className="flex items-center gap-2 text-xs font-medium px-2.5 sm:px-3 py-1 rounded-full bg-white/[0.04] border border-white/10"
            >
              {isFirebaseLive ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300 hidden sm:inline">Firebase Live</span>
                </>
              ) : (
                <>
                  <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="text-cyan-300 hidden sm:inline">Instant Test Mode (AI Bots)</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <NavLink
              to="/wallet"
              aria-label={`Wallet balance: ${(user?.coinBalance ?? 0).toLocaleString()} coins`}
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/20 to-yellow-500/10 border border-amber-500/30 hover:border-amber-400/60 transition"
            >
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="font-bold text-amber-300 text-xs sm:text-sm">
                {(user?.coinBalance ?? 0).toLocaleString()}
              </span>
              <span className="text-[11px] text-amber-200/70 hidden sm:inline">Coins</span>
            </NavLink>
            <NavLink to="/profile" aria-label="Open profile" className="hidden sm:flex lg:hidden">
              <Avatar src={user?.avatar} alt={user?.username} className="w-8 h-8 rounded-full border border-white/20" />
            </NavLink>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-3 pb-28 sm:p-5 sm:pb-28 lg:p-8 lg:pb-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Primary navigation"
        className="mobile-bottom-nav fixed inset-x-3 z-40 lg:hidden rounded-[1.6rem] border border-white/10 bg-[#0d1225]/95 p-1.5 shadow-2xl shadow-black/40 backdrop-blur-xl"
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
                    ? 'bg-gradient-to-br from-violet-500/25 to-cyan-500/15 text-white shadow-neon'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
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
