import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Dices, Star, Trophy } from 'lucide-react';
import { isFirebaseConfigured } from '../../services/firebase';
import * as store from '../../services/platformStore';

const MAIN_TRACK_COORDS = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

const START_OFFSETS = { red: 0, green: 13, yellow: 26, blue: 39 };
const SAFE_GLOBAL = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const HOME_COLUMNS = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};
const YARD_SLOTS = {
  red: [[2, 2], [2, 3], [3, 2], [3, 3]],
  green: [[2, 11], [2, 12], [3, 11], [3, 12]],
  yellow: [[11, 11], [11, 12], [12, 11], [12, 12]],
  blue: [[11, 2], [11, 3], [12, 2], [12, 3]],
};
const COLOR_STYLES = {
  red: { bg: 'bg-rose-500', ring: 'ring-rose-300', text: 'text-rose-400' },
  green: { bg: 'bg-emerald-500', ring: 'ring-emerald-300', text: 'text-emerald-400' },
  yellow: { bg: 'bg-amber-400', ring: 'ring-amber-200', text: 'text-amber-400' },
  blue: { bg: 'bg-sky-500', ring: 'ring-sky-300', text: 'text-sky-400' },
};

function getTokenCoord(color, progress, idx) {
  if (progress === -1) return YARD_SLOTS[color][idx];
  if (progress >= 0 && progress <= 50) return MAIN_TRACK_COORDS[(START_OFFSETS[color] + progress) % 52];
  if (progress >= 51 && progress <= 55) return HOME_COLUMNS[color][progress - 51];
  return [7, 7];
}

function getMovable(tokens, dice) {
  return tokens
    .map((p, idx) => ((p === -1 && dice === 6) || (p >= 0 && p + dice <= 56) ? idx : null))
    .filter((v) => v !== null);
}

function createInitialState(room) {
  const colors = room.players.length === 2 ? ['red', 'yellow'] : ['red', 'green', 'yellow', 'blue'];
  return {
    players: room.players.map((player, index) => ({
      ...player,
      color: colors[index % 4],
      tokens: [-1, -1, -1, -1],
      finishedCount: 0,
    })),
    turnIndex: 0,
    phase: 'ROLL',
    lastDice: null,
    movable: [],
    finished: false,
    winnerId: null,
    log: ['Match started! Roll the dice to begin.'],
    revision: 0,
  };
}

export default function LudoBoard({ room, currentUserId, onMatchEnd }) {
  const isLiveMatch = isFirebaseConfigured && !room.vsBot;
  const [state, setState] = useState(() => createInitialState(room));
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const actionLock = useRef(false);
  const reportedResult = useRef(false);

  const currentPlayer = state.players[state.turnIndex];
  const waitingForPlayers = isLiveMatch && room.players.length < room.minPlayers;
  const isMyTurn = !state.finished && !waitingForPlayers && currentPlayer?.userId === currentUserId;

  useEffect(() => {
    if (!isLiveMatch) return;
    setState(room.gameState || createInitialState(room));
  }, [isLiveMatch, room.gameState, room.id, room.players.length]);

  const commitState = useCallback(async (prev, next) => {
    if (!isLiveMatch) {
      setState(next);
      return;
    }
    if (actionLock.current) return;

    actionLock.current = true;
    setActionError('');
    setSubmitting(true);
    try {
      const saved = await store.saveLudoGameState(
        room.id,
        currentUserId,
        prev.revision || 0,
        next
      );
      setState(saved);
    } catch (error) {
      setActionError(error.message || 'Unable to update the game');
    } finally {
      actionLock.current = false;
      setSubmitting(false);
    }
  }, [currentUserId, isLiveMatch, room.id]);

  const applyMove = useCallback(
    (tokenIdx, prev) => {
      const next = structuredClone(prev);
      const pl = next.players[next.turnIndex];
      const dice = next.lastDice;
      const curProg = pl.tokens[tokenIdx];
      const newProg = curProg === -1 ? 0 : curProg + dice;
      pl.tokens[tokenIdx] = newProg;

      let captured = false;
      let reachedHome = false;
      if (newProg === 56) {
        pl.finishedCount = pl.tokens.filter((t) => t === 56).length;
        reachedHome = true;
        next.log = [`${pl.username} got a token home! (${pl.finishedCount}/4)`, ...next.log].slice(0, 10);
      } else if (newProg >= 0 && newProg <= 50) {
        const gPos = (START_OFFSETS[pl.color] + newProg) % 52;
        if (!SAFE_GLOBAL.has(gPos)) {
          next.players.forEach((other) => {
            if (other.userId === pl.userId) return;
            other.tokens.forEach((op, oi) => {
              if (op >= 0 && op <= 50 && (START_OFFSETS[other.color] + op) % 52 === gPos) {
                other.tokens[oi] = -1;
                captured = true;
                next.log = [`${pl.username} captured ${other.username}'s token!`, ...next.log].slice(0, 10);
              }
            });
          });
        }
      }

      if (pl.finishedCount === 4) {
        next.finished = true;
        next.winnerId = pl.userId;
        next.phase = 'FINISHED';
        next.movable = [];
        if (!isLiveMatch) {
          onMatchEnd({
            didWin: pl.userId === currentUserId,
            isDraw: false,
            summary: `${pl.username} won Ludo Arena!`,
          });
        }
        return next;
      }

      const extra = dice === 6 || captured || reachedHome;
      if (!extra) next.turnIndex = (next.turnIndex + 1) % next.players.length;
      next.phase = 'ROLL';
      next.movable = [];
      return next;
    },
    [currentUserId, isLiveMatch, onMatchEnd]
  );

  const handleRoll = useCallback(async () => {
    if (state.finished || state.phase !== 'ROLL' || submitting || !state.players.length) return;
    const next = structuredClone(state);
    const player = next.players[next.turnIndex];
    const dice = Math.floor(Math.random() * 6) + 1;
    next.lastDice = dice;
    const movable = getMovable(player.tokens, dice);
    if (movable.length === 0) {
      next.log = [`${player.username} rolled ${dice} (no moves).`, ...next.log].slice(0, 10);
      next.turnIndex = (next.turnIndex + 1) % next.players.length;
      next.phase = 'ROLL';
      next.movable = [];
    } else {
      next.log = [`${player.username} rolled ${dice}.`, ...next.log].slice(0, 10);
      next.phase = 'MOVE';
      next.movable = movable;
    }
    await commitState(state, next);
  }, [commitState, state, submitting]);

  const handleMove = async (tokenIndex) => {
    if (!isMyTurn || state.phase !== 'MOVE' || submitting) return;
    await commitState(state, applyMove(tokenIndex, state));
  };

  useEffect(() => {
    if (!state.finished) {
      reportedResult.current = false;
      return;
    }
    if (!isLiveMatch || reportedResult.current) return;
    reportedResult.current = true;
    const winner = state.players.find((player) => player.userId === state.winnerId);
    onMatchEnd({
      didWin: state.winnerId === currentUserId,
      isDraw: false,
      summary: `${winner?.username || 'A player'} won Ludo Arena!`,
    });
  }, [currentUserId, isLiveMatch, onMatchEnd, state.finished, state.players, state.winnerId]);

  // Bot turn automation
  useEffect(() => {
    if (state.finished || !currentPlayer?.isBot) return;
    const timer = setTimeout(() => {
      if (state.phase === 'ROLL') {
        handleRoll();
      } else if (state.phase === 'MOVE' && state.movable.length > 0) {
        const chosen = state.movable[0];
        setState((prev) => applyMove(chosen, prev));
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [state.finished, state.phase, state.movable, currentPlayer, handleRoll, applyMove]);

  const tokensAtCell = {};
  state.players.forEach((player) => {
    player.tokens.forEach((progress, tokenIdx) => {
      const [r, c] = getTokenCoord(player.color, progress, tokenIdx);
      const key = `${r},${c}`;
      if (!tokensAtCell[key]) tokensAtCell[key] = [];
      const isMovable =
        isMyTurn && player.userId === currentUserId && state.phase === 'MOVE' && state.movable.includes(tokenIdx);
      tokensAtCell[key].push({ player, tokenIdx, isMovable });
    });
  });

  const trackIndexByCell = {};
  MAIN_TRACK_COORDS.forEach(([r, c], idx) => {
    trackIndexByCell[`${r},${c}`] = idx;
  });

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-8 flex justify-center">
        <div
          className="w-full max-w-[540px] aspect-square grid gap-[1px] bg-slate-800/80 p-2 rounded-2xl border border-white/15 shadow-2xl"
          style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))', gridTemplateRows: 'repeat(15, minmax(0, 1fr))' }}
        >
          {Array.from({ length: 225 }).map((_, i) => {
            const r = Math.floor(i / 15);
            const c = i % 15;
            const key = `${r},${c}`;
            const cellTokens = tokensAtCell[key] || [];
            const trackIdx = trackIndexByCell[key];

            let bg = 'bg-slate-900/90';
            if (r < 6 && c < 6) bg = 'bg-rose-500/20';
            else if (r < 6 && c > 8) bg = 'bg-emerald-500/20';
            else if (r > 8 && c > 8) bg = 'bg-amber-400/20';
            else if (r > 8 && c < 6) bg = 'bg-sky-500/20';
            else if (r >= 6 && r <= 8 && c >= 6 && c <= 8) bg = 'bg-violet-600/30';
            else if (r === 7 && c >= 1 && c <= 5) bg = 'bg-rose-500/35';
            else if (c === 7 && r >= 1 && r <= 5) bg = 'bg-emerald-500/35';
            else if (r === 7 && c >= 9 && c <= 13) bg = 'bg-amber-400/35';
            else if (c === 7 && r >= 9 && r <= 13) bg = 'bg-sky-500/35';
            else if (trackIdx === 0) bg = 'bg-rose-500/50';
            else if (trackIdx === 13) bg = 'bg-emerald-500/50';
            else if (trackIdx === 26) bg = 'bg-amber-400/50';
            else if (trackIdx === 39) bg = 'bg-sky-500/50';

            const isSafe = trackIdx !== undefined && SAFE_GLOBAL.has(trackIdx);

            return (
              <div key={key} className={`relative flex items-center justify-center rounded-[3px] ${bg}`}>
                {isSafe && cellTokens.length === 0 && <Star className="w-2.5 h-2.5 text-white/40" />}
                {r === 7 && c === 7 && cellTokens.length === 0 && <Trophy className="w-3.5 h-3.5 text-amber-300" />}
                <div className="flex flex-wrap items-center justify-center gap-0.5 z-10">
                  {cellTokens.map(({ player, tokenIdx, isMovable }) => (
                    <button
                      key={`${player.userId}-${tokenIdx}`}
                      disabled={!isMovable || submitting}
                      onClick={() => isMovable && handleMove(tokenIdx)}
                      className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full ${COLOR_STYLES[player.color].bg} border border-white/80 transition-transform ${
                        isMovable ? 'ring-2 ring-white scale-125 animate-pulse cursor-pointer' : 'cursor-default'
                      }`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="xl:col-span-4 space-y-4">
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase text-slate-400 font-semibold">Turn & Dice</span>
            <span className={`text-xs font-bold ${COLOR_STYLES[currentPlayer?.color]?.text}`}>
              {waitingForPlayers ? 'Waiting for player' : `${currentPlayer?.username}'s Turn`}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-3xl font-display font-bold text-amber-300">
              {state.lastDice ?? '—'}
            </div>
            <button
              onClick={handleRoll}
              disabled={!isMyTurn || state.phase !== 'ROLL' || submitting}
              className="btn-primary flex-1 flex items-center justify-center gap-2 py-3.5"
            >
              <Dices className="w-5 h-5" />
              {state.phase === 'MOVE' && isMyTurn ? 'Select Token' : 'Roll Dice'}
            </button>
          </div>
          {isMyTurn && state.phase === 'MOVE' && (
            <p className="text-xs text-emerald-400">Click a pulsing token on the board to move {state.lastDice}.</p>
          )}
          {actionError && <p role="alert" className="text-xs text-rose-300">{actionError}</p>}
        </div>

        <div className="glass-card p-4 space-y-2">
          {state.players.map((p) => (
            <div key={p.userId} className="flex items-center justify-between p-2 rounded-xl bg-white/[0.03] text-sm">
              <div className="flex items-center gap-2">
                <span className={`w-3 h-3 rounded-full ${COLOR_STYLES[p.color].bg}`} />
                <span>{p.username}</span>
              </div>
              <span className="text-xs text-slate-300">{p.finishedCount}/4 Home</span>
            </div>
          ))}
        </div>

        <div className="glass-card p-4">
          <h4 className="text-xs uppercase text-slate-400 font-semibold mb-2">Match Feed</h4>
          <div className="space-y-1 max-h-32 overflow-y-auto text-xs text-slate-300">
            {state.log.map((entry, idx) => (
              <p key={idx}>• {entry}</p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
