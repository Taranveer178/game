import React, { useState, useEffect, useRef } from 'react';
import { Clock3, DoorOpen, RotateCcw, Trophy } from 'lucide-react';
import Avatar from '../common/Avatar';
import { isFirebaseConfigured } from '../../services/firebase';
import * as store from '../../services/platformStore';

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function checkResult(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winnerSymbol: board[a], line, isDraw: false };
    }
  }
  if (board.every((c) => c !== null)) return { winnerSymbol: null, line: null, isDraw: true };
  return null;
}

function createMatchId(roomId) {
  return `${roomId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function TicTacToeBoard({ room, currentUserId, isGuest = false, onMatchEnd, onRematch, onRematchDeclined }) {
  const [board, setBoard] = useState(Array(9).fill(null));
  const [turnSymbol, setTurnSymbol] = useState('X');
  const [result, setResult] = useState(null);
  const [moveError, setMoveError] = useState('');
  const [rematchLoading, setRematchLoading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(store.TURN_DURATION_SECONDS);
  const [localTurnExpiresAt, setLocalTurnExpiresAt] = useState(Date.now() + store.TURN_DURATION_SECONDS * 1000);
  const [localTimeoutCounts, setLocalTimeoutCounts] = useState({});
  const [localMatchId] = useState(() => createMatchId(room.id));
  const reportedResult = useRef(false);

  const p0 = room.players[0];
  const isLiveMultiplayer = isFirebaseConfigured && !room.vsBot;
  const p1 = room.players[1] || {
    userId: 'bot_1',
    username: isLiveMultiplayer ? 'Waiting for player…' : 'CyberBot',
    avatar: '',
    isBot: !isLiveMultiplayer,
  };
  const mySymbol = p0?.userId === currentUserId ? 'X' : 'O';
  const waitingForPlayer = isLiveMultiplayer && room.players.length < room.minPlayers;
  const turnExpiresAt = isLiveMultiplayer ? room.gameState?.turnExpiresAt : localTurnExpiresAt;
  const rematchRequest = room.rematchRequest;
  const rematchPending = rematchRequest?.status === 'pending';
  const requestedByMe = rematchPending && rematchRequest.requestedBy === currentUserId;
  const responseNeeded = rematchPending && rematchRequest.requestedBy !== currentUserId;
  const rematchDeclined = rematchRequest?.status === 'declined';
  const declinedByOther = rematchRequest?.status === 'declined' &&
    rematchRequest.requestedBy === currentUserId;
  const rematchOpponent = room.players.find((player) => player.userId !== currentUserId);

  useEffect(() => {
    if (!isLiveMultiplayer || waitingForPlayer || room.gameState?.result) return;
    store.initializeTicTacToeGame(room.id, currentUserId)
      .catch((error) => setMoveError(error.message || 'Unable to start the match timer'));
  }, [currentUserId, isLiveMultiplayer, room.gameState?.result, room.id, waitingForPlayer]);

  useEffect(() => {
    setBoard(Array(9).fill(null));
    setTurnSymbol('X');
    setResult(null);
    setMoveError('');
    setLocalTurnExpiresAt(Date.now() + store.TURN_DURATION_SECONDS * 1000);
    setLocalTimeoutCounts({});
    reportedResult.current = false;
  }, [room.id]);

  useEffect(() => {
    if (!isLiveMultiplayer || !room.gameState) return;
    setBoard(room.gameState.board);
    setTurnSymbol(room.gameState.turnSymbol);
    setResult(room.gameState.result);
  }, [isLiveMultiplayer, room.gameState]);

  useEffect(() => {
    if (result || waitingForPlayer || !turnExpiresAt) return undefined;
    const updateTimeLeft = () => {
      setSecondsLeft(Math.max(0, Math.ceil((turnExpiresAt - Date.now()) / 1000)));
    };
    updateTimeLeft();
    const countdown = setInterval(updateTimeLeft, 250);
    const timeout = setTimeout(() => {
      if (isLiveMultiplayer) {
        store.expireTicTacToeTurn(room.id, room.gameState?.revision || 0)
          .then((nextState) => {
            if (nextState) {
              setBoard(nextState.board);
              setTurnSymbol(nextState.turnSymbol);
              setResult(nextState.result);
            }
          })
          .catch((error) => setMoveError(error.message || 'Unable to apply turn timeout'));
        return;
      }

      const currentIndex = turnSymbol === 'X' ? 0 : 1;
      const currentPlayer = currentIndex === 0 ? p0 : p1;
      const timeoutCount = (localTimeoutCounts[currentPlayer.userId] || 0) + 1;
      const nextTimeoutCounts = { ...localTimeoutCounts, [currentPlayer.userId]: timeoutCount };
      setLocalTimeoutCounts(nextTimeoutCounts);
      if (timeoutCount >= 3) {
        const winnerSymbol = turnSymbol === 'X' ? 'O' : 'X';
        const timeoutResult = { winnerSymbol, line: null, isDraw: false, reason: 'forfeit' };
        setResult(timeoutResult);
        onMatchEnd({
          didWin: winnerSymbol === mySymbol,
          isDraw: false,
          summary: `${winnerSymbol === 'X' ? p0?.username : p1.username} won Tic Tac Toe by forfeit!`,
          matchId: localMatchId,
        });
        return;
      }
      setTurnSymbol(turnSymbol === 'X' ? 'O' : 'X');
      setLocalTurnExpiresAt(Date.now() + store.TURN_DURATION_SECONDS * 1000);
    }, Math.max(0, turnExpiresAt - Date.now()));
    return () => {
      clearInterval(countdown);
      clearTimeout(timeout);
    };
  }, [
    isLiveMultiplayer,
    localTimeoutCounts,
    mySymbol,
    onMatchEnd,
    p0,
    p1,
    result,
    room.gameState?.revision,
    room.id,
    turnExpiresAt,
    turnSymbol,
    waitingForPlayer,
  ]);

  useEffect(() => {
    if (!result) {
      reportedResult.current = false;
      return;
    }
    if (!isLiveMultiplayer || reportedResult.current) return;
    reportedResult.current = true;
    const winner = room.players[result.winnerSymbol === 'X' ? 0 : 1];
    onMatchEnd({
      didWin: result.winnerSymbol === mySymbol,
      isDraw: result.isDraw,
      summary: result.isDraw
        ? 'Tic Tac Toe Draw'
        : `${winner?.username || 'A player'} won Tic Tac Toe${result.reason === 'forfeit' ? ' by forfeit!' : '!'}`,
      matchId: room.gameState?.matchId || localMatchId,
    });
  }, [isLiveMultiplayer, localMatchId, mySymbol, onMatchEnd, result, room.gameState?.matchId, room.players]);

  // Bot move when playing vsBot
  useEffect(() => {
    if (result || !p1.isBot || turnSymbol !== 'O') return;
    const timer = setTimeout(() => {
      const empty = board.map((v, i) => (v === null ? i : null)).filter((v) => v !== null);
      if (empty.length === 0) return;

      // Smart tactical bot: win if possible, block X if needed, else center/random
      let choice = null;
      for (const sym of ['O', 'X']) {
        for (const idx of empty) {
          const copy = [...board];
          copy[idx] = sym;
          if (checkResult(copy)?.winnerSymbol === sym) {
            choice = idx;
            break;
          }
        }
        if (choice !== null) break;
      }
      if (choice === null) choice = empty.includes(4) ? 4 : empty[Math.floor(Math.random() * empty.length)];

      const next = [...board];
      next[choice] = 'O';
      setBoard(next);
      const res = checkResult(next);
      if (res) {
        setResult(res);
        onMatchEnd({
          didWin: res.winnerSymbol === mySymbol,
          isDraw: res.isDraw,
          summary: res.isDraw ? 'Tic Tac Toe Draw' : res.winnerSymbol === mySymbol ? 'Won Tic Tac Toe vs CyberBot' : 'Lost Tic Tac Toe vs CyberBot',
          matchId: localMatchId,
        });
      } else {
        setTurnSymbol('X');
      }
      setLocalTimeoutCounts((counts) => ({ ...counts, [p1.userId]: 0 }));
      if (!res) setLocalTurnExpiresAt(Date.now() + store.TURN_DURATION_SECONDS * 1000);
    }, 450);
    return () => clearTimeout(timer);
  }, [board, turnSymbol, result, p1.isBot, mySymbol, onMatchEnd]);

  const handleMove = async (idx) => {
    if (result || waitingForPlayer || board[idx] !== null || turnSymbol !== mySymbol) return;
    if (turnExpiresAt && Date.now() >= turnExpiresAt) return;
    setMoveError('');
    if (isLiveMultiplayer) {
      try {
        await store.playTicTacToeMove(room.id, currentUserId, idx);
      } catch (error) {
        setMoveError(error.message || 'Unable to submit your move');
      }
      return;
    }

    const next = [...board];
    next[idx] = mySymbol;
    setBoard(next);
    setLocalTimeoutCounts((counts) => ({ ...counts, [currentUserId]: 0 }));
    const res = checkResult(next);
    if (res) {
      setResult(res);
      onMatchEnd({
        didWin: res.winnerSymbol === mySymbol,
        isDraw: res.isDraw,
        summary: res.isDraw ? 'Tic Tac Toe Draw' : res.winnerSymbol === mySymbol ? 'Won Tic Tac Toe!' : 'Lost Tic Tac Toe',
        matchId: localMatchId,
      });
    } else {
      setTurnSymbol(mySymbol === 'X' ? 'O' : 'X');
      setLocalTurnExpiresAt(Date.now() + store.TURN_DURATION_SECONDS * 1000);
    }
  };

  const handleRematch = async () => {
    if (isLiveMultiplayer) {
      setRematchLoading(true);
      try {
        await store.requestTicTacToeRematch(room.id, currentUserId);
      } catch (error) {
        setMoveError(error.message || 'Unable to start a rematch');
      } finally {
        setRematchLoading(false);
      }
      return;
    }
    onRematch();
  };

  const respondToRematch = async (decision) => {
    setRematchLoading(true);
    setMoveError('');
    try {
      await store.respondToTicTacToeRematch(room.id, currentUserId, decision);
      if (decision === 'accept') onRematch();
      else onRematchDeclined();
    } catch (error) {
      setMoveError(error.message || 'Unable to respond to the rematch');
      setRematchLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-6">
      {responseNeeded && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/55 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="rematch-title"
            className="w-full max-w-sm space-y-4 rounded-3xl border-4 border-amber-300 bg-white p-6 text-center shadow-[0_8px_0_rgba(180,83,9,0.2)]"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-yellow-100 text-amber-700">
              <RotateCcw className="h-7 w-7" />
            </div>
            <div>
              <h2 id="rematch-title" className="font-display text-xl font-extrabold">
                {rematchOpponent?.username || 'Your friend'} wants another round!
              </h2>
              <p className="mt-2 text-sm text-slate-600">Want to play again, or head back to the rooms?</p>
            </div>
            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => respondToRematch('accept')}
                disabled={rematchLoading}
                className="btn-primary min-h-12"
              >
                {rematchLoading ? 'Starting…' : 'Yes! Play Again'}
              </button>
              <button
                type="button"
                onClick={() => respondToRematch('leave')}
                disabled={rematchLoading}
                className="btn-secondary min-h-12 inline-flex items-center justify-center gap-2"
              >
                <DoorOpen className="h-4 w-4" /> Leave Room
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 w-full max-w-md">
        {[
          { p: p0, sym: 'X', color: 'text-rose-600' },
          { p: p1, sym: 'O', color: 'text-sky-700' },
        ].map(({ p, sym, color }) => (
          <div
            key={sym}
            className={`glass-card p-3 flex items-center gap-3 ${
              !result && turnSymbol === sym ? 'border-emerald-400 bg-emerald-50' : ''
            }`}
          >
            <Avatar
              src={p?.avatar}
              alt={p?.username}
              className="w-10 h-10 rounded-full bg-amber-100"
            />
            <div>
              <p className="text-sm font-semibold">{p?.username}</p>
              <p className={`text-xs font-bold ${color}`}>{p?.forfeited ? 'Forfeited' : `Symbol: ${sym}`}</p>
              {!p?.forfeited && (room.gameState?.timeoutCounts?.[p?.userId] || localTimeoutCounts[p?.userId] || 0) > 0 && (
                <p className="text-[10px] text-amber-300">
                  {room.gameState?.timeoutCounts?.[p?.userId] || localTimeoutCounts[p?.userId]}/3 missed turns
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {result ? (
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-yellow-100 border border-yellow-300">
          <Trophy className="w-4 h-4 text-amber-700" />
          <span className="text-sm font-semibold">
            {result.isDraw
            ? (isGuest ? 'Draw!' : 'Draw! Entry coins refunded.')
              : result.winnerSymbol === mySymbol
            ? (isGuest ? 'Victory!' : 'Victory! You won the coin pot!')
              : `${room.players[result.winnerSymbol === 'X' ? 0 : 1]?.username || p1.username} won${result.reason === 'forfeit' ? ' by forfeit!' : ' this round!'}`}
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <p className={`text-sm font-semibold ${turnSymbol === mySymbol ? 'text-emerald-700' : 'text-slate-500'}`}>
            {waitingForPlayer
              ? 'Waiting for another player to join…'
              : turnSymbol === mySymbol
                ? `Your Turn (${mySymbol})`
                : isLiveMultiplayer
                  ? `${turnSymbol === 'X' ? p0?.username : p1.username}'s turn`
                  : `${p1.username} is thinking...`}
          </p>
          {!waitingForPlayer && (
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold ${secondsLeft <= 8 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
              <Clock3 className="h-3 w-3" /> {secondsLeft}s
            </span>
          )}
        </div>
      )}
      {!result && !waitingForPlayer && (
        <p className="text-[10px] text-slate-500">30 seconds per turn · 3 missed turns means a forfeit</p>
      )}

      {moveError && <p role="alert" className="text-sm text-rose-700">{moveError}</p>}

      <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-amber-50 border-2 border-amber-200">
        {board.map((cell, idx) => {
          const isWin = result?.line?.includes(idx);
          return (
            <button
              key={idx}
              disabled={Boolean(result) || waitingForPlayer || cell !== null || turnSymbol !== mySymbol}
              onClick={() => handleMove(idx)}
              className={`w-24 h-24 sm:w-28 sm:h-28 rounded-2xl flex items-center justify-center text-4xl sm:text-5xl font-display font-bold transition-all ${
                isWin
                  ? 'bg-emerald-100 border-b-4 border-emerald-500'
                  : 'bg-white border-b-4 border-slate-200 hover:bg-yellow-50'
              }`}
            >
              {cell === 'X' && <span className="text-rose-600">X</span>}
              {cell === 'O' && <span className="text-sky-700">O</span>}
            </button>
          );
        })}
      </div>

      {result && !isLiveMultiplayer && (
        <button onClick={handleRematch} className="btn-primary flex items-center gap-2 text-sm">
          <RotateCcw className="w-4 h-4" /> Play Again
        </button>
      )}
      {result && isLiveMultiplayer && requestedByMe && (
        <p role="status" className="rounded-2xl bg-yellow-100 px-4 py-3 text-center text-sm font-semibold text-amber-900">
          Waiting for {rematchOpponent?.username || 'the other player'} to choose.
        </p>
      )}
      {result && isLiveMultiplayer && !rematchPending && !rematchDeclined && (
        <button
          onClick={handleRematch}
          disabled={rematchLoading || room.players.some((player) => player.forfeited)}
          className="btn-primary flex items-center gap-2 text-sm"
        >
          <RotateCcw className="w-4 h-4" /> {rematchLoading ? 'Sending request…' : 'Ask to Play Again'}
        </button>
      )}
      {declinedByOther && (
        <div className="flex flex-col items-center gap-3 text-center">
          <p role="status" className="text-sm font-semibold text-slate-700">
            {rematchOpponent?.username || 'The other player'} chose to leave this room.
          </p>
          <button type="button" onClick={onRematchDeclined} className="btn-secondary">
            Back to Rooms
          </button>
        </div>
      )}
      {result && isLiveMultiplayer && rematchDeclined && !declinedByOther && (
        <button type="button" onClick={onRematchDeclined} className="btn-secondary">
          Back to Rooms
        </button>
      )}
    </div>
  );
}
