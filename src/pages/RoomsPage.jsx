import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, KeyRound, Coins, Users, Bot } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import * as store from '../services/platformStore';
import RoomEntryConfirmation from '../components/common/RoomEntryConfirmation';

export default function RoomsPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [rooms, setRooms] = useState([]);
  const [roomCodeInput, setRoomCodeInput] = useState(() => searchParams.get('code')?.toUpperCase() || '');
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState('');
  const [pendingEntry, setPendingEntry] = useState(null);
  const [processingEntry, setProcessingEntry] = useState(false);
  const [form, setForm] = useState({
    gameType: 'tictactoe',
    name: '',
    entryFee: 100,
    maxPlayers: 2,
    isPrivate: false,
    vsBot: false,
  });

  useEffect(() => {
    return store.subscribeToPublicRooms(
      setRooms,
      (subscriptionError) => setError(subscriptionError.message || 'Unable to load public rooms')
    );
  }, []);

  const createRoom = async () => {
    setError('');
    try {
      const room = await store.createOrJoinRoom({ ...form, user });
      await refreshUser();
      navigate(`/rooms/${room.id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const requestCreate = (e) => {
    e.preventDefault();
    setError('');
    setPendingEntry({
      action: 'create',
      gameName: `${form.gameType.toUpperCase()} room`,
      entryFee: form.entryFee,
    });
  };

  const joinRoom = async (idOrCode) => {
    setError('');
    try {
      const room = await store.joinExistingRoom(idOrCode, user);
      await refreshUser();
      navigate(`/rooms/${room.id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const requestJoin = async (idOrCode) => {
    setError('');
    try {
      const room = await store.getRoomByIdOrCode(idOrCode);
      const alreadyJoined = room.players.some((player) => player.userId === user.id);
      setPendingEntry({
        action: 'join',
        idOrCode,
        gameName: room.name,
        entryFee: alreadyJoined ? 0 : room.entryFee,
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const confirmEntry = async () => {
    if (!pendingEntry) return;
    setProcessingEntry(true);
    if (pendingEntry.action === 'create') {
      await createRoom();
    } else {
      await joinRoom(pendingEntry.idOrCode);
    }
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl">Game Rooms</h1>
          <p className="text-sm text-slate-400">Create a live room and share its code, or join an open room below.</p>
        </div>
        <button onClick={() => setShowCreate(!showCreate)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus className="w-4 h-4" /> Create Room
        </button>
      </div>

      {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (roomCodeInput.trim()) requestJoin(roomCodeInput.trim());
        }}
        className="flex gap-2 max-w-md"
      >
        <div className="relative flex-1">
          <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
          <input
            type="text"
            value={roomCodeInput}
            onChange={(e) => setRoomCodeInput(e.target.value.replace(/-/g, '').toUpperCase())}
            placeholder="Enter 5-character room code"
            className="w-full pl-9 pr-3 py-2 rounded-xl border text-sm uppercase"
          />
        </div>
        <button type="submit" className="btn-secondary text-sm">Join Code</button>
      </form>

      {showCreate && (
        <form onSubmit={requestCreate} className="glass-card p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Game</label>
            <select
              value={form.gameType}
              onChange={(e) => setForm({ ...form, gameType: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900"
            >
              <option value="tictactoe">Tic Tac Toe</option>
              <option value="snake">Neon Snake Battle</option>
              <option value="ludo">Ludo Arena</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Room Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Arena Match"
              className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Entry Fee</label>
            <input
              type="number"
              min={0}
              step={10}
              value={form.entryFee}
              onChange={(e) => setForm({ ...form, entryFee: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              id="vsBot"
              type="checkbox"
              checked={form.vsBot}
              onChange={(e) => setForm({ ...form, vsBot: e.target.checked })}
              className="w-4 h-4 accent-violet-500"
            />
            <label htmlFor="vsBot" className="text-sm text-slate-300 flex items-center gap-1">
              <Bot className="w-4 h-4 text-cyan-400" /> Fill with AI Bots (Instant Play)
            </label>
          </div>
          <button type="submit" className="btn-primary text-sm sm:col-span-2 lg:col-span-1">
            Create & Enter
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {rooms.length === 0 ? (
          <div className="col-span-full glass-card p-10 text-center text-slate-400 text-sm">
            No open live rooms right now. Create a room and share its code to invite players.
          </div>
        ) : (
          rooms.map((r) => (
            <div key={r.id} className="glass-card p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                    {r.gameType}
                  </span>
                  <span className="text-xs font-mono text-slate-400">{r.roomCode}</span>
                </div>
                <h3 className="font-display font-bold">{r.name}</h3>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-white/10">
                <div className="flex gap-3 text-xs">
                  <span className="text-amber-300 flex items-center gap-1"><Coins className="w-3.5 h-3.5" /> {r.entryFee}</span>
                  <span className="text-slate-300 flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {r.players.length}/{r.maxPlayers}</span>
                </div>
                <button onClick={() => requestJoin(r.id)} className="btn-primary text-xs px-3 py-1.5">Enter</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
