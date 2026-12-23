import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Gamepad2, Users, Trophy, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import * as store from '../services/platformStore';
import GameThumbnail from '../components/common/GameThumbnail';

export default function LandingPage() {
  const { user } = useAuth();
  const homePath = user?.isGuest ? '/guest/rooms' : user ? '/dashboard' : '/register';

  return (
    <div className="min-h-screen bg-[#fff9e9] text-slate-900">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-3" aria-label="WePlay home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500">
            <Gamepad2 className="h-6 w-6 text-white" />
          </span>
          <span>
            <span className="block font-display text-xl font-extrabold">WePlay</span>
            <span className="block text-[10px] font-semibold uppercase tracking-widest text-emerald-700">Play together</span>
          </span>
        </Link>
        <nav className="flex items-center gap-2 sm:gap-3" aria-label="Account navigation">
          {user ? (
            <Link to={homePath} className="btn-primary inline-flex items-center gap-2 text-sm">
              {user.isGuest ? 'Back to guest rooms' : 'Go to dashboard'} <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link to="/login" className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-amber-100">
                Sign in
              </Link>
              <Link to="/guest" className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 sm:inline-flex">
                Play as guest
              </Link>
              <Link to="/register" className="btn-primary text-sm">
                Join free
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-8 sm:px-6 sm:pb-20 lg:grid-cols-2 lg:px-8 lg:pt-14">
          <div>
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
              <Zap className="h-3.5 w-3.5" /> Your next game night starts here
            </span>
            <h1 className="max-w-2xl font-display text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
              Play, compete, and <span className="text-rose-600">have more fun.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Challenge friends or take on AI in classic favorites and quick-fire multiplayer games. Every match is a new chance to climb the leaderboard.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={homePath} className="btn-primary inline-flex items-center gap-2 px-5">
                {user?.isGuest ? 'Back to guest rooms' : user ? 'Open dashboard' : 'Get started for free'} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/guest" className="btn-secondary inline-flex items-center gap-2">
                Play as guest
              </Link>
              <a href="#games" className="btn-secondary inline-flex items-center gap-2">
                <Gamepad2 className="h-4 w-4" /> Explore games
              </a>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-slate-600">
              <span className="inline-flex items-center gap-2"><Users className="h-4 w-4 text-emerald-700" /> Play with friends</span>
              <span className="inline-flex items-center gap-2"><Trophy className="h-4 w-4 text-amber-700" /> Climb the leaderboard</span>
            </div>
          </div>

          <div className="relative rounded-[2rem] border border-amber-200 bg-amber-100 p-5 shadow-[0_8px_0_rgba(180,83,9,0.1)] sm:p-8">
            <div className="absolute -right-4 -top-4 flex h-16 w-16 rotate-6 items-center justify-center rounded-2xl border-4 border-white bg-rose-500 text-white shadow-lg">
              <Gamepad2 className="h-8 w-8" />
            </div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">Pick your next challenge</p>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {store.DEFAULT_GAMES.filter((game) => !game.isComingSoon).slice(0, 4).map((game, index) => (
                <div key={game.slug} className={`overflow-hidden rounded-2xl border-4 border-white bg-white shadow-md ${index % 2 ? 'mt-5' : ''}`}>
                  <GameThumbnail slug={game.slug} className="h-28 w-full sm:h-36" />
                  <div className="p-3">
                    <h2 className="font-display text-sm font-bold sm:text-base">{game.name}</h2>
                    <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">{game.tagline}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="games" className="border-t border-amber-200 bg-white/70">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Game on</p>
                <h2 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">Find your kind of fun</h2>
              </div>
              <Link to={user ? '/games' : '/register'} className="inline-flex items-center gap-1 text-sm font-bold text-rose-700 hover:text-rose-900">
                {user ? 'See all games' : 'Join to start playing'} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {store.DEFAULT_GAMES.map((game) => (
                <div key={game.slug} className="rounded-2xl border border-amber-100 bg-white p-4">
                  <h3 className="font-display font-bold">{game.name}</h3>
                  <p className="mt-1 text-sm text-slate-600">{game.tagline}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-7xl px-4 py-6 text-center text-xs text-slate-500 sm:px-6 lg:px-8">
        WePlay — good games, great company.
      </footer>
    </div>
  );
}
