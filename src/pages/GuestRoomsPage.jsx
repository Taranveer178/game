import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Bot, KeyRound, Plus, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import * as store from '../services/platformStore';

export default function GuestRoomsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [rooms, setRooms] = useState([]);
  const [roomCode, setRoomCode] = useState(() => searchParams.get('code')?.toUpperCase() || '');
  const [gameType, setGameType] = useState('tictactoe');
  const [playStyle, setPlayStyle] = useState('friends');
  const [roomName, setRoomName] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    return store.subscribeToPublicRooms(
      (publicRooms) => setRooms(publicRooms.filter((room) => room.entryFee === 0)),
      (subscriptionError) => setError(subscriptionError.message || 'Unable to load public rooms')
    );
  }, []);

  const createRoom = async (event) => {
    event.preventDefault();
    setError('');
    setWorking(true);
    try {
      const room = await store.createOrJoinRoom({
        gameType,
        tier: 'Classic',
        entryFee: 0,
        maxPlayers: gameType === 'tictactoe' ? 2 : 4,
        isPrivate: true,
        name: roomName.trim() || undefined,
        user,
        vsBot: playStyle === 'ai',
      });
      navigate(`/guest/rooms/${room.id}`);
    } catch (createError) {
      setError(createError.message || 'Unable to create room');
      setWorking(false);
    }
  };

  const joinRoom = async (idOrCode) => {
    setError('');
    setWorking(true);
    try {
      const room = await store.getRoomByIdOrCode(idOrCode);
      if (room.entryFee !== 0) throw new Error('Guest play is only available in free rooms');
      const joinedRoom = await store.joinExistingRoom(idOrCode, user);
      navigate(`/guest/rooms/${joinedRoom.id}`);
    } catch (joinError) {
      setError(joinError.message || 'Unable to join room');
      setWorking(false);
    }
  };

  return (
    <div className="space-y-6">
      <section>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Guest play · no coins</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">Play with friends</h1>
        <p className="mt-2 text-sm text-slate-600">Create a free room with friends, join by code, or play against AI.</p>
      </section>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={createRoom} className="glass-card space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Plus className="h-5 w-5 text-rose-600" />
            <h2 className="font-display text-lg font-bold">Start a game</h2>
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Choose how to play</span>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Choose how to play">
              <button
                type="button"
                aria-pressed={playStyle === 'friends'}
                onClick={() => setPlayStyle('friends')}
                className={playStyle === 'friends' ? 'btn-primary text-sm' : 'btn-secondary text-sm'}
              >
                With friends
              </button>
              <button
                type="button"
                aria-pressed={playStyle === 'ai'}
                onClick={() => setPlayStyle('ai')}
                className={playStyle === 'ai' ? 'btn-primary inline-flex items-center justify-center gap-2 text-sm' : 'btn-secondary inline-flex items-center justify-center gap-2 text-sm'}
              >
                <Bot className="h-4 w-4" /> Against AI
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="guest-game" className="mb-1.5 block text-xs font-semibold text-slate-600">Game</label>
            <select
              id="guest-game"
              value={gameType}
              onChange={(event) => setGameType(event.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
            >
              <option value="tictactoe">Tic Tac Toe</option>
              <option value="snake">Neon Snake Battle</option>
              <option value="ludo">Ludo Arena</option>
            </select>
          </div>
          <div>
            <label htmlFor="guest-room-name" className="mb-1.5 block text-xs font-semibold text-slate-600">Room name (optional)</label>
            <input
              id="guest-room-name"
              value={roomName}
              onChange={(event) => setRoomName(event.target.value)}
              maxLength={40}
              placeholder="Game night"
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
            />
          </div>
          <button type="submit" disabled={working} className="btn-primary inline-flex items-center gap-2">
            {working ? 'Starting...' : playStyle === 'ai' ? 'Play against AI' : 'Create free room'} <ArrowRight className="h-4 w-4" />
          </button>
          <p className="text-xs text-slate-500">
            {playStyle === 'ai'
              ? 'Start immediately with AI opponents. No entry fee.'
              : 'The room code is all your friends need to join. No entry fee.'}
          </p>
        </form>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (roomCode.trim()) joinRoom(roomCode.trim());
          }}
          className="glass-card space-y-4 p-5 sm:p-6"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-emerald-700" />
            <h2 className="font-display text-lg font-bold">Join by room code</h2>
          </div>
          <div>
            <label htmlFor="guest-room-code" className="mb-1.5 block text-xs font-semibold text-slate-600">5-character code</label>
            <input
              id="guest-room-code"
              value={roomCode}
              onChange={(event) => setRoomCode(event.target.value.replace(/-/g, '').toUpperCase())}
              maxLength={5}
              placeholder="ABC23"
              className="w-full rounded-xl border px-3 py-2.5 text-sm uppercase"
            />
          </div>
          <button type="submit" disabled={working || !roomCode.trim()} className="btn-secondary inline-flex items-center gap-2">
            {working ? 'Joining...' : 'Join room'} <ArrowRight className="h-4 w-4" />
          </button>
          <p className="text-xs text-slate-500">Guest play can join free rooms only.</p>
        </form>
      </div>

      <section className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">Open free rooms</h2>
          <p className="text-sm text-slate-600">Or jump into a public room waiting for players.</p>
        </div>
        {rooms.length === 0 ? (
          <div className="glass-card p-6 text-center text-sm text-slate-500">No public free rooms are open right now. Create one and invite your friends.</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => (
              <article key={room.id} className="glass-card flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">{room.gameType}</p>
                  <h3 className="truncate font-display font-bold">{room.name}</h3>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
                    <Users className="h-3.5 w-3.5" /> {room.players.length}/{room.maxPlayers} players
                  </p>
                </div>
                <button
                  type="button"
                  disabled={working}
                  onClick={() => joinRoom(room.id)}
                  className="btn-primary shrink-0 px-3 py-2 text-xs"
                >
                  Join
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
