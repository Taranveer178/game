import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Coins, Users, Trophy, DoorOpen, Copy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import * as store from '../services/platformStore';
import TicTacToeBoard from '../components/games/TicTacToeBoard';
import SnakeArena from '../components/games/SnakeArena';
import LudoBoard from '../components/games/LudoBoard';

export default function GameRoomPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [room, setRoom] = useState(null);
  const [payoutInfo, setPayoutInfo] = useState(null);
  const [matchKey, setMatchKey] = useState(0);
  const [inviteMessage, setInviteMessage] = useState('');

  useEffect(() => {
    const unsub = store.subscribeToRoom(id, setRoom);
    return () => unsub();
  }, [id]);

  const handleMatchEnd = useCallback(
    async ({ didWin, isDraw, summary }) => {
      if (!room || !user) return;
      const res = await store.settleMatchPayout({
        room,
        userId: user.id,
        didWin,
        isDraw,
        summary,
      });
      setPayoutInfo({ ...res, summary, didWin, isDraw });
      await refreshUser();
    },
    [room, user, refreshUser]
  );

  const handleRematch = async () => {
    setPayoutInfo(null);
    setMatchKey((k) => k + 1);
  };

  const copyInviteLink = async () => {
    try {
      const inviteLink = `${window.location.origin}/rooms?code=${encodeURIComponent(room.roomCode)}`;
      await navigator.clipboard.writeText(inviteLink);
      setInviteMessage('Invite link copied. Share it so your friend can join this room.');
    } catch {
      setInviteMessage('Could not copy the invite link. Share the room code instead.');
    }
  };

  if (!room) {
    return (
      <div className="glass-card p-10 text-center text-slate-400">
        Loading room...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300">
              {room.gameType}
            </span>
            <h1 className="font-display font-bold text-xl">{room.name}</h1>
          </div>
          <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
            <span className="text-amber-300 font-semibold flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" /> Entry: {room.entryFee}
            </span>
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> {room.players.length}/{room.maxPlayers}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-cyan-400">Code: {room.roomCode}</span>
              <button onClick={copyInviteLink} className="text-xs text-violet-300 hover:text-violet-200 flex items-center gap-1">
                <Copy className="w-3.5 h-3.5" /> Invite
              </button>
            </div>
          </div>
          {inviteMessage && <p role="status" className="text-xs text-cyan-300 mt-2">{inviteMessage}</p>}
        </div>
        <button onClick={() => navigate('/rooms')} className="btn-secondary text-xs flex items-center gap-1.5">
          <DoorOpen className="w-4 h-4" /> Exit Arena
        </button>
      </div>

      {payoutInfo && (
        <div className="glass-card p-5 border-amber-500/40 bg-gradient-to-r from-amber-500/15 to-violet-500/10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-7 h-7 text-amber-400" />
            <div>
              <h3 className="font-display font-bold text-lg">{payoutInfo.summary}</h3>
              <p className="text-xs text-slate-300">
                Pot: {payoutInfo.potTotal} coins • Commission: {payoutInfo.commission} coins • Your Payout:{' '}
                <span className="text-amber-300 font-bold">+{payoutInfo.payout} coins</span>
              </p>
            </div>
          </div>
          <button onClick={() => navigate('/games')} className="btn-primary text-xs">
            Back to Games
          </button>
        </div>
      )}

      <div className="glass-card p-6">
        {room.gameType === 'tictactoe' && (
          <TicTacToeBoard
            key={matchKey}
            room={room}
            currentUserId={user?.id}
            onMatchEnd={handleMatchEnd}
            onRematch={handleRematch}
          />
        )}
        {room.gameType === 'snake' && (
          <SnakeArena
            key={matchKey}
            room={room}
            currentUserId={user?.id}
            onMatchEnd={handleMatchEnd}
          />
        )}
        {room.gameType === 'ludo' && (
          <LudoBoard
            key={matchKey}
            room={room}
            currentUserId={user?.id}
            onMatchEnd={handleMatchEnd}
          />
        )}
      </div>
    </div>
  );
}
