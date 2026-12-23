import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Coins, Bot, Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import * as store from '../services/platformStore';
import GameThumbnail from '../components/common/GameThumbnail';
import RoomEntryConfirmation from '../components/common/RoomEntryConfirmation';

export default function GamesPage() {
  const { user, refreshUser, isFirebaseLive } = useAuth();
  const [selectedTier, setSelectedTier] = useState({});
  const [error, setError] = useState('');
  const [pendingEntry, setPendingEntry] = useState(null);
  const [processingEntry, setProcessingEntry] = useState(false);
  const navigate = useNavigate();

  const startMatch = async (game, vsBot, tierName) => {
    setError('');
    const tierObj = game.tiers.find((t) => t.tier === tierName) || { tier: 'Classic', entryFee: 100, maxPlayers: game.maxPlayers };
    try {
      const room = await store.createOrJoinRoom({
        gameType: game.slug,
        tier: tierObj.tier,
        entryFee: tierObj.entryFee,
        maxPlayers: tierObj.maxPlayers,
        user,
        vsBot,
      });
      await refreshUser();
      navigate(`/rooms/${room.id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const confirmEntry = async () => {
    if (!pendingEntry) return;
    setProcessingEntry(true);
    await startMatch(pendingEntry.game, pendingEntry.vsBot, pendingEntry.tier);
    setProcessingEntry(false);
    setPendingEntry(null);
  };

  return (
    <div className="space-y-5 sm:space-y-7">
      <RoomEntryConfirmation
        entry={pendingEntry}
        balance={user?.coinBalance}
        processing={processingEntry}
        onCancel={() => setPendingEntry(null)}
        onProceed={confirmEntry}
      />
      <div className="relative overflow-hidden rounded-[1.75rem] border border-violet-400/20 bg-gradient-to-br from-violet-600/20 via-[#11152c] to-cyan-600/10 p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-fuchsia-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 right-1/4 h-40 w-40 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-cyan-300/20 bg-cyan-400/10 px-3 py-1 text-[10px] font-bold tracking-[0.16em] text-cyan-200">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-300" />
            NEXUS ARCADE
          </span>
          <h1 className="max-w-xl font-display text-3xl font-bold leading-tight sm:text-4xl">
            Pick your next <span className="bg-gradient-to-r from-violet-300 to-cyan-200 bg-clip-text text-transparent">adventure</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">
            Choose a game, set your stake, and challenge a friend—or jump in against AI.
          </p>
        </div>
      </div>
      {error && <div role="alert" className="rounded-2xl border border-rose-400/20 bg-rose-500/15 p-3 text-sm text-rose-200">{error}</div>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 2xl:grid-cols-3">
        {store.DEFAULT_GAMES.map((game) => {
          const activeTier = selectedTier[game.slug] || 'Classic';
          return (
            <article key={game.slug} className="glass-card group flex flex-col gap-4 rounded-[1.7rem] p-3.5 transition duration-300 hover:-translate-y-1 hover:border-violet-400/30 hover:shadow-neon sm:gap-5 sm:p-5">
              <GameThumbnail slug={game.slug} className="h-48 sm:h-52" />
              <div className="px-0.5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-lg font-bold leading-tight sm:text-xl">{game.name}</h2>
                  <span className="flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-slate-300 sm:text-xs">
                    <Users className="h-3.5 w-3.5" /> {game.minPlayers}–{game.maxPlayers}
                  </span>
                </div>
                <p className="mt-1.5 min-h-10 text-xs leading-relaxed text-slate-400 sm:text-sm">{game.description}</p>
              </div>

              {!game.isComingSoon ? (
                <>
                  <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                    {game.tiers.map((t) => (
                      <button
                        key={t.tier}
                        onClick={() => setSelectedTier({ ...selectedTier, [game.slug]: t.tier })}
                        aria-pressed={activeTier === t.tier}
                        className={`min-h-14 rounded-xl border px-1.5 py-2 text-left transition active:scale-95 sm:px-2 ${
                          activeTier === t.tier
                            ? 'border-violet-400/70 bg-violet-500/20 text-white shadow-[0_0_18px_rgba(139,92,246,0.16)]'
                            : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <p className="truncate text-[10px] font-bold sm:text-xs">{t.tier}</p>
                        <p className="mt-0.5 flex items-center gap-0.5 text-[10px] text-amber-300 sm:gap-1 sm:text-[11px]">
                          <Coins className="w-3 h-3" /> {t.entryFee}
                        </p>
                      </button>
                    ))}
                  </div>
                  <div className={`mt-auto grid gap-2 ${isFirebaseLive ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    <button
                      onClick={() => {
                        const tier = selectedTier[game.slug] || 'Classic';
                        const tierInfo = game.tiers.find((item) => item.tier === tier);
                        setPendingEntry({
                          game,
                          gameName: `${game.name} (${tier})`,
                          entryFee: tierInfo?.entryFee ?? 100,
                          tier,
                          vsBot: true,
                        });
                      }}
                      className="btn-primary flex min-h-11 items-center justify-center gap-1.5 px-2 text-[11px] sm:text-xs"
                    >
                      <Bot className="h-4 w-4 shrink-0" /> Play vs AI
                    </button>
                    {isFirebaseLive && (
                      <button
                        onClick={() => {
                          const tier = selectedTier[game.slug] || 'Classic';
                          const tierInfo = game.tiers.find((item) => item.tier === tier);
                          setPendingEntry({
                            game,
                            gameName: `${game.name} (${tier})`,
                            entryFee: tierInfo?.entryFee ?? 100,
                            tier,
                            vsBot: false,
                          });
                        }}
                          className="btn-secondary flex min-h-11 items-center justify-center gap-1.5 px-2 text-[11px] sm:text-xs"
                      >
                          <Globe className="h-4 w-4 shrink-0" /> Host Live
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="mt-auto rounded-2xl border border-amber-300/15 bg-amber-300/[0.06] p-3 text-center text-xs text-amber-100/80">
                  <span className="font-semibold text-amber-200">Coming soon.</span> Carrom Strike is in the works.
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
