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
  const { user, refreshUser, logout } = useAuth();
  const roomsPath = user?.isGuest ? '/guest/rooms' : '/rooms';
  const [room, setRoom] = useState(null);
  const [payoutInfo, setPayoutInfo] = useState(null);
  const [finishedMatchId, setFinishedMatchId] = useState(null);
  const [matchKey, setMatchKey] = useState(0);
  const [inviteMessage, setInviteMessage] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState('');
  const [leaveDestination, setLeaveDestination] = useState('/rooms');

  useEffect(() => {
    const unsub = store.subscribeToRoom(id, setRoom);
    return () => unsub();
  }, [id]);

  const handleMatchEnd = useCallback(
    async (result) => {
      if (!room) return;
      const { didWin, isDraw, summary, matchId } = result;
      setFinishedMatchId(matchId || room.gameState?.matchId || room.id);
      if (!user || user.isGuest) return;
      const res = await store.settleMatchPayout({
        room,
        userId: user.id,
        didWin,
        isDraw,
        summary,
        matchId,
      });
      setPayoutInfo({ ...res, summary, didWin, isDraw, matchId });
      await refreshUser();
    },
    [room, user, refreshUser]
  );

  const handleRematch = async () => {
    setPayoutInfo(null);
    setFinishedMatchId(null);
    setMatchKey((k) => k + 1);
  };

  useEffect(() => {
    if (finishedMatchId && room?.gameState?.matchId && finishedMatchId !== room.gameState.matchId) {
      setFinishedMatchId(null);
    }
  }, [finishedMatchId, room?.gameState?.matchId]);

  useEffect(() => {
    if (
      payoutInfo?.matchId &&
      room?.gameState?.matchId &&
      payoutInfo.matchId !== room.gameState.matchId
    ) {
      setPayoutInfo(null);
    }
  }, [payoutInfo?.matchId, room?.gameState?.matchId]);

  const localMatchFinished = Boolean(
    finishedMatchId &&
    (!room?.gameState?.matchId || finishedMatchId === room.gameState.matchId)
  );
  const matchFinished = Boolean(
    room?.status === 'finished' ||
    room?.gameState?.finished ||
    room?.gameState?.result ||
    localMatchFinished
  );
  const activeMatch = room?.status === 'playing' && room.players.length >= room.minPlayers && !matchFinished;

  useEffect(() => {
    if (matchFinished && confirmLeave) setConfirmLeave(false);
  }, [confirmLeave, matchFinished]);

  const requestLeave = () => {
    if (activeMatch) {
      setLeaveDestination(roomsPath);
      setLeaveError('');
      setConfirmLeave(true);
    } else {
      navigate(roomsPath);
    }
  };

  useEffect(() => {
    if (!activeMatch) return undefined;
    const interceptNavigation = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      const logoutButton = target?.closest('[data-room-exit="logout"]');
      if (logoutButton) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setLeaveDestination('/__logout__');
        setLeaveError('');
        setConfirmLeave(true);
        return;
      }

      const anchor = target?.closest('a[href]');
      if (!anchor || anchor.target || anchor.hasAttribute('download')) return;

      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin || destination.pathname === window.location.pathname) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setLeaveDestination(`${destination.pathname}${destination.search}${destination.hash}`);
      setLeaveError('');
      setConfirmLeave(true);
    };

    document.addEventListener('click', interceptNavigation, true);
    return () => document.removeEventListener('click', interceptNavigation, true);
  }, [activeMatch]);

  const leaveAndForfeit = async () => {
    if (!room || !user || leaving) return;
    setLeaving(true);
    setLeaveError('');
    try {
      const outcome = await store.forfeitRoom(room.id, user.id);
      if (!user.isGuest && (outcome.didForfeit || outcome.gameState?.forfeitedUserId === user.id)) {
        const winnerId = outcome.winnerId || outcome.gameState?.winnerId;
        const winner = outcome.room.players.find((player) => player.userId === winnerId);
        const summary = `${user.username} left the game; ${winner?.username || 'The other player'} wins.`;
        await store.settleMatchPayout({
          room: outcome.room,
          userId: user.id,
          didWin: false,
          isDraw: false,
          summary,
        });
        await refreshUser();
      }
      if (leaveDestination === '/__logout__') {
        await logout();
        navigate('/');
      } else {
        navigate(leaveDestination);
      }
    } catch (error) {
      setLeaveError(error.message || 'Unable to leave the match');
      setLeaving(false);
    }
  };

  const copyInviteLink = async () => {
    try {
      const roomPath = user?.isGuest ? '/guest/rooms' : '/rooms';
      const inviteLink = `${window.location.origin}${roomPath}?code=${encodeURIComponent(room.roomCode)}`;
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
            <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700">
              {room.gameType}
            </span>
            <h1 className="font-display font-bold text-xl">{room.name}</h1>
          </div>
          <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
            {!user?.isGuest && (
              <span className="text-amber-300 font-semibold flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" /> Entry: {room.entryFee}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> {room.players.length}/{room.maxPlayers}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-cyan-400">Code: {room.roomCode}</span>
              <button onClick={copyInviteLink} className="text-xs text-violet-700 hover:text-violet-900 flex items-center gap-1">
                <Copy className="w-3.5 h-3.5" /> Invite
              </button>
            </div>
          </div>
          {inviteMessage && <p role="status" className="text-xs text-cyan-300 mt-2">{inviteMessage}</p>}
        </div>
        <button onClick={requestLeave} className="btn-secondary text-xs flex items-center gap-1.5">
          <DoorOpen className="w-4 h-4" /> Exit Arena
        </button>
      </div>

      {confirmLeave && !matchFinished && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/55 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-room-title"
            className="glass-card w-full max-w-md space-y-5 border-2 border-rose-200 p-6"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                <DoorOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 id="leave-room-title" className="font-display text-xl font-bold">Leave this match?</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-300">
                  If you leave now, you lose this game and the other player wins.
                  {leaveDestination === '/__logout__' && ' You will be signed out after leaving the match.'}
                </p>
              </div>
            </div>
            {leaveError && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{leaveError}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmLeave(false)}
                disabled={leaving}
                className="btn-secondary min-h-11 text-sm"
              >
                Keep Playing
              </button>
              <button
                type="button"
                onClick={leaveAndForfeit}
                disabled={leaving}
                className="min-h-11 rounded-xl border-b-4 border-rose-800 bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {leaving
                  ? leaveDestination === '/__logout__' ? 'Leaving & signing out…' : 'Leaving game…'
                  : leaveDestination === '/__logout__' ? 'Leave & Sign Out' : 'Leave Game'}
              </button>
            </div>
          </div>
        </div>
      )}

      {payoutInfo && (
        <div className="glass-card p-5 border-amber-300 bg-yellow-50 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-7 h-7 text-amber-700" />
            <div>
              <h3 className="font-display font-bold text-lg">{payoutInfo.summary}</h3>
              <p className="text-xs text-slate-300">
                Pot: {payoutInfo.potTotal} coins • Commission: {payoutInfo.commission} coins • Your Payout:{' '}
                <span className="text-amber-800 font-bold">+{payoutInfo.payout} coins</span>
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
            isGuest={user?.isGuest}
            onMatchEnd={handleMatchEnd}
            onRematch={handleRematch}
            onRematchDeclined={() => navigate(roomsPath)}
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
