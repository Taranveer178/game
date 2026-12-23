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
    <div className="space-y-6">
      <RoomEntryConfirmation
        entry={pendingEntry}
        balance={user?.coinBalance}
        processing={processingEntry}
        onCancel={() => setPendingEntry(null)}
        onProceed={confirmEntry}
      />
      <div>
        <h1 className="font-display font-bold text-2xl">Multiplayer Games</h1>
        <p className="text-sm text-slate-400">Pick a tier and launch an instant match vs AI Bots or host a live room.</p>
      </div>
      {error && <div className="p-3 rounded-xl bg-rose-500/15 text-rose-300 text-sm">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {store.DEFAULT_GAMES.map((game) => {
          const activeTier = selectedTier[game.slug] || 'Classic';
          return (
            <div key={game.slug} className="glass-card p-6 flex flex-col gap-4 group">
              <GameThumbnail slug={game.slug} className="h-44" />
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-xl">{game.name}</h2>
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> {game.minPlayers}–{game.maxPlayers} Players
                  </span>
                </div>
                <p className="text-sm text-slate-400 mt-1">{game.description}</p>
              </div>

              {!game.isComingSoon ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {game.tiers.map((t) => (
                      <button
                        key={t.tier}
                        onClick={() => setSelectedTier({ ...selectedTier, [game.slug]: t.tier })}
                        className={`p-2 rounded-xl border text-left transition ${
                          activeTier === t.tier
                            ? 'border-violet-500 bg-violet-500/20 text-white'
                            : 'border-white/10 bg-white/[0.03] text-slate-300'
                        }`}
                      >
                        <p className="text-xs font-bold">{t.tier}</p>
                        <p className="text-[11px] text-amber-300 flex items-center gap-1 mt-0.5">
                          <Coins className="w-3 h-3" /> {t.entryFee}
                        </p>
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-3">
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
                      className="btn-primary flex-1 text-xs flex items-center justify-center gap-1.5"
                    >
                      <Bot className="w-4 h-4" /> Play vs AI ({activeTier})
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
                        className="btn-secondary text-xs flex items-center gap-1.5"
                      >
                        <Globe className="w-4 h-4" /> Host Live
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-center text-xs text-slate-400">
                  Carrom Strike is planned as a future expansion and is not yet playable.
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
