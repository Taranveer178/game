import React, { useState, useEffect, useRef } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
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

export default function TicTacToeBoard({ room, currentUserId, onMatchEnd, onRematch }) {
  const [board, setBoard] = useState(Array(9).fill(null));
  const [turnSymbol, setTurnSymbol] = useState('X');
  const [result, setResult] = useState(null);
  const [moveError, setMoveError] = useState('');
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

  useEffect(() => {
    setBoard(Array(9).fill(null));
    setTurnSymbol('X');
    setResult(null);
    setMoveError('');
    reportedResult.current = false;
  }, [room.id]);

  useEffect(() => {
    if (!isLiveMultiplayer || !room.gameState) return;
    setBoard(room.gameState.board);
    setTurnSymbol(room.gameState.turnSymbol);
    setResult(room.gameState.result);
  }, [isLiveMultiplayer, room.gameState]);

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
      summary: result.isDraw ? 'Tic Tac Toe Draw' : `${winner?.username || 'A player'} won Tic Tac Toe!`,
    });
  }, [isLiveMultiplayer, mySymbol, onMatchEnd, result, room.players]);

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
        });
      } else {
        setTurnSymbol('X');
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [board, turnSymbol, result, p1.isBot, mySymbol, onMatchEnd]);

  const handleMove = async (idx) => {
    if (result || waitingForPlayer || board[idx] !== null || turnSymbol !== mySymbol) return;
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
    const res = checkResult(next);
    if (res) {
      setResult(res);
      onMatchEnd({
        didWin: res.winnerSymbol === mySymbol,
        isDraw: res.isDraw,
        summary: res.isDraw ? 'Tic Tac Toe Draw' : res.winnerSymbol === mySymbol ? 'Won Tic Tac Toe!' : 'Lost Tic Tac Toe',
      });
    } else {
      setTurnSymbol(mySymbol === 'X' ? 'O' : 'X');
    }
  };

  const handleRematch = async () => {
    if (isLiveMultiplayer) {
      try {
        await store.resetTicTacToeGame(room.id, currentUserId);
      } catch (error) {
        setMoveError(error.message || 'Unable to start a rematch');
        return;
      }
    }
    onRematch();
  };

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="grid grid-cols-2 gap-4 w-full max-w-md">
        {[
          { p: p0, sym: 'X', color: 'text-violet-400' },
          { p: p1, sym: 'O', color: 'text-cyan-400' },
        ].map(({ p, sym, color }) => (
          <div
            key={sym}
            className={`glass-card p-3 flex items-center gap-3 ${
              !result && turnSymbol === sym ? 'border-violet-500 shadow-neon bg-violet-500/10' : ''
            }`}
          >
            <Avatar
              src={p?.avatar}
              alt={p?.username}
              className="w-10 h-10 rounded-full bg-slate-800"
            />
            <div>
              <p className="text-sm font-semibold">{p?.username}</p>
              <p className={`text-xs font-bold ${color}`}>Symbol: {sym}</p>
            </div>
          </div>
        ))}
      </div>

      {result ? (
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/15">
          <Trophy className="w-4 h-4 text-amber-400" />
          <span className="text-sm font-semibold">
            {result.isDraw
              ? 'Draw! Entry coins refunded.'
              : result.winnerSymbol === mySymbol
              ? 'Victory! You won the coin pot!'
              : `${p1.username} won this round!`}
          </span>
        </div>
      ) : (
        <p className={`text-sm font-semibold ${turnSymbol === mySymbol ? 'text-emerald-400' : 'text-slate-400'}`}>
          {waitingForPlayer
            ? 'Waiting for another player to join…'
            : turnSymbol === mySymbol
              ? `Your Turn (${mySymbol})`
              : isLiveMultiplayer
                ? `${turnSymbol === 'X' ? p0?.username : p1.username}'s turn`
                : `${p1.username} is thinking...`}
        </p>
      )}

      {moveError && <p role="alert" className="text-sm text-rose-300">{moveError}</p>}

      <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-white/[0.03] border border-white/10">
        {board.map((cell, idx) => {
          const isWin = result?.line?.includes(idx);
          return (
            <button
              key={idx}
              disabled={Boolean(result) || waitingForPlayer || cell !== null || turnSymbol !== mySymbol}
              onClick={() => handleMove(idx)}
              className={`w-24 h-24 sm:w-28 sm:h-28 rounded-2xl flex items-center justify-center text-4xl sm:text-5xl font-display font-bold transition-all ${
                isWin
                  ? 'bg-emerald-500/20 border-2 border-emerald-400'
                  : 'bg-white/[0.05] border border-white/10 hover:bg-white/[0.09]'
              }`}
            >
              {cell === 'X' && <span className="text-violet-400">X</span>}
              {cell === 'O' && <span className="text-cyan-400">O</span>}
            </button>
          );
        })}
      </div>

      {result && (
        <button onClick={handleRematch} className="btn-primary flex items-center gap-2 text-sm">
          <RotateCcw className="w-4 h-4" /> Play Again
        </button>
      )}
    </div>
  );
}
