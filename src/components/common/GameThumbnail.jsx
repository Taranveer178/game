import React from 'react';
import { Dices, Gamepad2, Grid3X3, Disc } from 'lucide-react';

const THEME_MAP = {
  ludo: {
    gradient: 'from-violet-600/40 via-fuchsia-600/20 to-amber-500/30',
    border: 'border-violet-500/30',
    icon: Dices,
    badge: '2–4 Players',
  },
  snake: {
    gradient: 'from-emerald-500/30 via-cyan-600/25 to-blue-600/30',
    border: 'border-cyan-500/30',
    icon: Gamepad2,
    badge: '2–4 Players',
  },
  tictactoe: {
    gradient: 'from-blue-600/35 via-indigo-600/25 to-violet-600/30',
    border: 'border-blue-500/30',
    icon: Grid3X3,
    badge: '1v1 Duel',
  },
  carrom: {
    gradient: 'from-slate-700/40 via-slate-800/30 to-slate-900/40',
    border: 'border-slate-600/30',
    icon: Disc,
    badge: 'Coming Soon',
  },
};

export default function GameThumbnail({ slug, className = 'h-36' }) {
  const theme = THEME_MAP[slug] || THEME_MAP.tictactoe;
  const Icon = theme.icon;

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${theme.gradient} border ${theme.border} flex items-center justify-center ${className}`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.14),transparent_55%)]" />
      <Icon className="w-14 h-14 text-white/90 drop-shadow-[0_0_18px_rgba(139,92,246,0.65)] transition-transform duration-300 group-hover:scale-110" />
      <span className="absolute top-2.5 right-2.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-black/50 backdrop-blur-md border border-white/10 text-slate-200">
        {theme.badge}
      </span>
    </div>
  );
}
