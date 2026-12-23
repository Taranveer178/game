import React from 'react';
import { Dices, Gamepad2, Grid3X3, Disc } from 'lucide-react';

const THEME_MAP = {
  ludo: {
    surface: 'bg-amber-100',
    border: 'border-amber-300',
    icon: Dices,
    category: 'STRATEGY',
    alt: 'Colorful Ludo board with four player tokens',
    badge: '2–4 Players',
  },
  snake: {
    surface: 'bg-emerald-100',
    border: 'border-emerald-300',
    icon: Gamepad2,
    category: 'ARCADE',
    alt: 'Neon snakes racing across a glowing grid',
    badge: '2–4 Players',
  },
  tictactoe: {
    surface: 'bg-sky-100',
    border: 'border-sky-300',
    icon: Grid3X3,
    category: 'QUICK DUEL',
    alt: 'X and O symbols on a Tic Tac Toe board',
    badge: '1v1 Duel',
  },
  carrom: {
    surface: 'bg-rose-100',
    border: 'border-rose-300',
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
      className={`relative isolate overflow-hidden rounded-2xl ${theme.surface} border-2 ${theme.border} ${className}`}
    >
      <img
        src={`/games/${gameSlug}.svg`}
        alt={theme.alt}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute left-2 bottom-2 flex items-center gap-1.5 rounded-full border border-white bg-white/95 px-2.5 py-1 text-[9px] font-bold tracking-[0.14em] text-slate-800">
        <Icon className="h-3.5 w-3.5 text-rose-600" />
        {theme.category}
      </div>
      <span className="absolute right-2 top-2 rounded-full border border-white bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-slate-800">
        {theme.badge}
      </span>
    </div>
  );
}
