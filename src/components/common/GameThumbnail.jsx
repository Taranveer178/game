import React from 'react';
import { Dices, Gamepad2, Grid3X3, Disc } from 'lucide-react';

const THEME_MAP = {
  ludo: {
    gradient: 'from-violet-600/40 via-fuchsia-600/20 to-amber-500/30',
    border: 'border-violet-500/30',
    icon: Dices,
    category: 'STRATEGY',
    alt: 'Colorful Ludo board with four player tokens',
    badge: '2–4 Players',
  },
  snake: {
    gradient: 'from-emerald-500/30 via-cyan-600/25 to-blue-600/30',
    border: 'border-cyan-500/30',
    icon: Gamepad2,
    category: 'ARCADE',
    alt: 'Neon snakes racing across a glowing grid',
    badge: '2–4 Players',
  },
  tictactoe: {
    gradient: 'from-blue-600/35 via-indigo-600/25 to-violet-600/30',
    border: 'border-blue-500/30',
    icon: Grid3X3,
    category: 'QUICK DUEL',
    alt: 'Glowing X and O symbols on a Tic Tac Toe board',
    badge: '1v1 Duel',
  },
  carrom: {
    gradient: 'from-slate-700/40 via-slate-800/30 to-slate-900/40',
    border: 'border-slate-600/30',
    icon: Disc,
    category: 'COMING SOON',
    alt: 'Carrom board with colorful striker and coins',
    badge: 'Coming Soon',
  },
};

export default function GameThumbnail({ slug, className = 'h-36' }) {
  const gameSlug = THEME_MAP[slug] ? slug : 'tictactoe';
  const theme = THEME_MAP[gameSlug];
  const Icon = theme.icon;

  return (
    <div
      className={`group/game-art relative isolate overflow-hidden rounded-2xl bg-gradient-to-br ${theme.gradient} border ${theme.border} ${className}`}
    >
      <img
        src={`/games/${gameSlug}.svg`}
        alt={theme.alt}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover/game-art:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-black/10" />
      <div className="absolute left-3 bottom-3 flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/45 px-2.5 py-1 text-[9px] font-bold tracking-[0.14em] text-white/90 backdrop-blur-md">
        <Icon className="h-3.5 w-3.5 text-cyan-200" />
        {theme.category}
      </div>
      <span className="absolute right-2.5 top-2.5 rounded-full border border-white/15 bg-slate-950/55 px-2.5 py-1 text-[10px] font-semibold text-slate-100 backdrop-blur-md">
        {theme.badge}
      </span>
    </div>
  );
}
