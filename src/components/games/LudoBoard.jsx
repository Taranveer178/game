import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Dices, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import { isFirebaseConfigured } from '../../services/firebase';
import * as store from '../../services/platformStore';

let ludoAudioContext;

function playTone(frequency, duration = 0.08, delay = 0, waveform = 'sine') {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) return;
  if (!ludoAudioContext) ludoAudioContext = new AudioContextConstructor();
  const context = ludoAudioContext;
  if (context.state === 'suspended') void context.resume();

  const oscillator = context.createOscillator();
  const volume = context.createGain();
  const startAt = context.currentTime + delay;
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  volume.gain.setValueAtTime(0.0001, startAt);
  volume.gain.exponentialRampToValueAtTime(0.035, startAt + 0.01);
  volume.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(volume);
  volume.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.02);
}

function playDiceRollSound() {
  for (let tick = 0; tick < 6; tick += 1) {
    playTone(180 + Math.random() * 260, 0.045, tick * 0.075, 'square');
  }
}

function playTokenMoveSound(step) {
  playTone(390 + (step % 4) * 55, 0.055, 0, 'triangle');
}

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
  red: { bg: 'bg-rose-500', token: 'bg-rose-500', glow: '', ring: 'ring-rose-400', text: 'text-rose-700' },
  green: { bg: 'bg-emerald-500', token: 'bg-emerald-500', glow: '', ring: 'ring-emerald-400', text: 'text-emerald-700' },
  yellow: { bg: 'bg-amber-400', token: 'bg-amber-400', glow: '', ring: 'ring-amber-400', text: 'text-amber-800' },
  blue: { bg: 'bg-sky-500', token: 'bg-sky-500', glow: '', ring: 'ring-sky-400', text: 'text-sky-700' },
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

function expireLocalTurn(state) {
  const next = structuredClone(state);
  const player = next.players[next.turnIndex];
  if (!player) return next;

  const count = (next.timeoutCounts?.[player.userId] || 0) + 1;
  next.timeoutCounts = { ...(next.timeoutCounts || {}), [player.userId]: count };
  next.revision = (next.revision || 0) + 1;
  next.lastDice = null;
  next.movable = [];
  next.phase = 'ROLL';
  next.log = [`${player.username} ran out of time (${count}/3).`, ...next.log].slice(0, 10);

  if (count >= 3) {
    player.forfeited = true;
    next.finished = true;
    next.winnerId = next.players.find((other) => other.userId !== player.userId)?.userId || null;
    next.forfeitedUserId = player.userId;
    next.phase = 'FINISHED';
    next.turnExpiresAt = null;
    next.log = [`${player.username} forfeited after three missed turns.`, ...next.log].slice(0, 10);
  } else {
    next.turnIndex = (next.turnIndex + 1) % next.players.length;
    next.turnExpiresAt = Date.now() + store.TURN_DURATION_SECONDS * 1000;
  }
  return next;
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
    turnExpiresAt: Date.now() + store.TURN_DURATION_SECONDS * 1000,
    timeoutCounts: {},
    matchId: `${room.id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  };
}

export default function LudoBoard({ room, currentUserId, onMatchEnd }) {
  const isLiveMatch = isFirebaseConfigured && !room.vsBot;
  const [state, setState] = useState(() => createInitialState(room));
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isRolling, setIsRolling] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(store.TURN_DURATION_SECONDS);
  const [animatedToken, setAnimatedToken] = useState(null);
  const actionLock = useRef(false);
  const reportedResult = useRef(false);
  const previousState = useRef(null);
  const movementTimer = useRef(null);
  const diceAnimationTimer = useRef(null);
  const previousRevision = useRef(state.revision);

  const currentPlayer = state.players[state.turnIndex];
  const isHost = room.players[0]?.userId === currentUserId;
  const waitingForPlayers = isLiveMatch && room.players.length < room.minPlayers;
  const isMyTurn = !state.finished && !waitingForPlayers && currentPlayer?.userId === currentUserId;

  const animateDiceRoll = useCallback(() => {
    if (soundEnabled) playDiceRollSound();
    setIsRolling(true);
    clearTimeout(diceAnimationTimer.current);
    diceAnimationTimer.current = setTimeout(() => setIsRolling(false), 700);
  }, [soundEnabled]);

  useEffect(() => {
    if (!isLiveMatch) return;
    setState(room.gameState || createInitialState(room));
  }, [isLiveMatch, room.gameState, room.id, room.players.length]);

  useEffect(() => {
    if (!isLiveMatch || waitingForPlayers || !isHost || room.gameState?.finished || room.gameState?.turnExpiresAt) return;
    store.initializeLudoGame(room.id, currentUserId, createInitialState(room))
      .then(setState)
      .catch((error) => setActionError(error.message || 'Unable to start the Ludo match'));
  }, [currentUserId, isHost, isLiveMatch, room, room.gameState?.finished, room.gameState?.turnExpiresAt, room.id, waitingForPlayers]);

  useEffect(() => {
    if (state.finished || waitingForPlayers || !state.turnExpiresAt) return undefined;
    const updateTimeLeft = () => {
      setSecondsLeft(Math.max(0, Math.ceil((state.turnExpiresAt - Date.now()) / 1000)));
    };
    updateTimeLeft();
    const countdown = setInterval(updateTimeLeft, 250);
    const timeout = setTimeout(() => {
      if (isLiveMatch) {
        store.expireLudoTurn(room.id, state.revision || 0)
          .then((nextState) => { if (nextState) setState(nextState); })
          .catch((error) => setActionError(error.message || 'Unable to apply turn timeout'));
        return;
      }

      const next = expireLocalTurn(state);
      setState(next);
      if (next.finished) {
        const winner = next.players.find((player) => player.userId === next.winnerId);
        onMatchEnd({
          didWin: next.winnerId === currentUserId,
          isDraw: false,
          summary: `${winner?.username || 'A player'} won Ludo Arena by forfeit!`,
          matchId: next.matchId,
        });
      }
    }, Math.max(0, state.turnExpiresAt - Date.now()));
    return () => {
      clearInterval(countdown);
      clearTimeout(timeout);
    };
  }, [currentUserId, isLiveMatch, onMatchEnd, room.id, state, waitingForPlayers]);

  useEffect(() => () => {
    clearInterval(movementTimer.current);
    clearTimeout(diceAnimationTimer.current);
  }, []);

  useEffect(() => {
    const newRoll = state.revision !== previousRevision.current && state.log?.[0]?.includes(' rolled ');
    previousRevision.current = state.revision;
    if (newRoll && !isRolling) animateDiceRoll();
  }, [animateDiceRoll, isRolling, state.log, state.revision]);

  useEffect(() => {
    const previous = previousState.current;
    previousState.current = state;
    if (!previous || previous.finished || state.finished) return;

    for (const player of state.players) {
      const previousPlayer = previous.players.find((entry) => entry.userId === player.userId);
      if (!previousPlayer) continue;
      const tokenIndex = player.tokens.findIndex(
        (progress, index) => progress !== previousPlayer.tokens[index] && progress >= 0
      );
      if (tokenIndex === -1) continue;

      const from = previousPlayer.tokens[tokenIndex];
      const to = player.tokens[tokenIndex];
      const path = [getTokenCoord(player.color, from, tokenIndex)];
      const firstProgress = from < 0 ? 0 : from + 1;
      for (let progress = firstProgress; progress <= to; progress += 1) {
        path.push(getTokenCoord(player.color, progress, tokenIndex));
      }
      if (path.length < 2) continue;

      clearInterval(movementTimer.current);
      let step = 0;
      setAnimatedToken({ userId: player.userId, tokenIndex, position: path[0] });
      if (soundEnabled) playTokenMoveSound(step);
      movementTimer.current = setInterval(() => {
        step += 1;
        if (step >= path.length) {
          clearInterval(movementTimer.current);
          setAnimatedToken(null);
          return;
        }
        setAnimatedToken({ userId: player.userId, tokenIndex, position: path[step] });
        if (soundEnabled) playTokenMoveSound(step);
      }, 110);
      break;
    }
  }, [soundEnabled, state]);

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
        next.turnExpiresAt = null;
        if (!isLiveMatch) {
          onMatchEnd({
            didWin: pl.userId === currentUserId,
            isDraw: false,
            summary: `${pl.username} won Ludo Arena!`,
            matchId: next.matchId,
          });
        }
        return next;
      }

      const extra = dice === 6 || captured || reachedHome;
      if (!extra) next.turnIndex = (next.turnIndex + 1) % next.players.length;
      next.phase = 'ROLL';
      next.movable = [];
      next.timeoutCounts = { ...(next.timeoutCounts || {}), [pl.userId]: 0 };
      next.turnExpiresAt = Date.now() + store.TURN_DURATION_SECONDS * 1000;
      return next;
    },
    [currentUserId, isLiveMatch, onMatchEnd]
  );

  const handleRoll = useCallback(async () => {
    if (state.finished || state.phase !== 'ROLL' || submitting || isRolling || !state.players.length) return;
    if (state.turnExpiresAt && Date.now() >= state.turnExpiresAt) return;
    animateDiceRoll();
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
      next.timeoutCounts = { ...(next.timeoutCounts || {}), [player.userId]: 0 };
      next.turnExpiresAt = Date.now() + store.TURN_DURATION_SECONDS * 1000;
    } else {
      next.log = [`${player.username} rolled ${dice}.`, ...next.log].slice(0, 10);
      next.phase = 'MOVE';
      next.movable = movable;
    }
    await commitState(state, next);
  }, [animateDiceRoll, commitState, isRolling, state, submitting]);

  const handleMove = async (tokenIndex) => {
    if (!isMyTurn || state.phase !== 'MOVE' || submitting || isRolling) return;
    if (state.turnExpiresAt && Date.now() >= state.turnExpiresAt) return;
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
      summary: state.forfeitedUserId
        ? `${winner?.username || 'A player'} won Ludo Arena by forfeit!`
        : `${winner?.username || 'A player'} won Ludo Arena!`,
      matchId: state.matchId,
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
      const [r, c] = animatedToken?.userId === player.userId && animatedToken.tokenIndex === tokenIdx
        ? animatedToken.position
        : getTokenCoord(player.color, progress, tokenIdx);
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
          className="w-full max-w-[540px] aspect-square grid gap-[1px] bg-slate-300 p-2 rounded-2xl border border-slate-300"
          style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))', gridTemplateRows: 'repeat(15, minmax(0, 1fr))' }}
        >
          {Array.from({ length: 225 }).map((_, i) => {
            const r = Math.floor(i / 15);
            const c = i % 15;
            const key = `${r},${c}`;
            const cellTokens = tokensAtCell[key] || [];
            const trackIdx = trackIndexByCell[key];

            let bg = 'bg-white';
            if (r < 6 && c < 6) bg = 'bg-rose-100';
            else if (r < 6 && c > 8) bg = 'bg-emerald-100';
            else if (r > 8 && c > 8) bg = 'bg-amber-100';
            else if (r > 8 && c < 6) bg = 'bg-sky-100';
            else if (r >= 6 && r <= 8 && c >= 6 && c <= 8) bg = 'bg-violet-200';
            else if (r === 7 && c >= 1 && c <= 5) bg = 'bg-rose-300';
            else if (c === 7 && r >= 1 && r <= 5) bg = 'bg-emerald-300';
            else if (r === 7 && c >= 9 && c <= 13) bg = 'bg-amber-300';
            else if (c === 7 && r >= 9 && r <= 13) bg = 'bg-sky-300';
            else if (trackIdx === 0) bg = 'bg-rose-400';
            else if (trackIdx === 13) bg = 'bg-emerald-400';
            else if (trackIdx === 26) bg = 'bg-amber-400';
            else if (trackIdx === 39) bg = 'bg-sky-400';

            const isSafe = trackIdx !== undefined && SAFE_GLOBAL.has(trackIdx);

            return (
              <div key={key} className={`relative flex items-center justify-center rounded-[3px] ${bg}`}>
                {isSafe && cellTokens.length === 0 && <Star className="w-2.5 h-2.5 text-slate-500" />}
                {r === 7 && c === 7 && cellTokens.length === 0 && <Trophy className="w-3.5 h-3.5 text-amber-700" />}
                <div className="flex flex-wrap items-center justify-center gap-0.5 z-10">
                  {cellTokens.map(({ player, tokenIdx, isMovable }) => (
                    <button
                      key={`${player.userId}-${tokenIdx}`}
                      disabled={!isMovable || submitting || isRolling}
                      onClick={() => isMovable && handleMove(tokenIdx)}
                      aria-label={`${player.username}'s token ${tokenIdx + 1}`}
                      className={`relative h-4 w-4 rounded-full border-2 border-white ${COLOR_STYLES[player.color].token} transition-transform duration-100 sm:h-5 sm:w-5 ${
                        isMovable ? `ring-2 ${COLOR_STYLES[player.color].ring} scale-125 animate-pulse cursor-pointer` : 'cursor-default'
                      }`}
                    >
                      <span className="absolute left-[3px] top-[2px] h-1.5 w-1.5 rounded-full bg-white/80 shadow-sm sm:left-1 sm:top-1 sm:h-2 sm:w-2" />
                    </button>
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
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold ${COLOR_STYLES[currentPlayer?.color]?.text}`}>
                {waitingForPlayers ? 'Waiting for player' : `${currentPlayer?.username}'s Turn`}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${secondsLeft <= 8 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                {waitingForPlayers || state.finished ? '—' : `${secondsLeft}s`}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className={`ludo-dice flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-slate-200 bg-white text-3xl font-display font-bold text-slate-900 ${isRolling ? 'ludo-dice-rolling' : ''}`}>
              {isRolling ? <Dices className="h-8 w-8 text-rose-600" /> : state.lastDice ?? '—'}
            </div>
            <button
              onClick={handleRoll}
              disabled={!isMyTurn || state.phase !== 'ROLL' || submitting || isRolling}
              className="btn-primary flex-1 flex items-center justify-center gap-2 py-3.5"
            >
              <Dices className="w-5 h-5" />
              {state.phase === 'MOVE' && isMyTurn ? 'Select Token' : 'Roll Dice'}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((enabled) => !enabled)}
              aria-label={soundEnabled ? 'Mute game sounds' : 'Enable game sounds'}
              title={soundEnabled ? 'Mute game sounds' : 'Enable game sounds'}
              className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition hover:bg-amber-50"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>
          {isMyTurn && state.phase === 'MOVE' && (
            <p className="text-xs text-emerald-400">Click a pulsing token on the board to move {state.lastDice}.</p>
          )}
          {actionError && <p role="alert" className="text-xs text-rose-300">{actionError}</p>}
        </div>

        <div className="glass-card p-4 space-y-2">
          {state.players.map((p) => (
            <div key={p.userId} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 text-sm">
              <div className="flex items-center gap-2">
                <span className={`h-3.5 w-3.5 rounded-full border border-white ${COLOR_STYLES[p.color].token}`} />
                <span>{p.username}</span>
              </div>
              <span className="text-xs text-slate-300">
                {p.forfeited
                  ? 'Forfeited'
                  : (state.timeoutCounts?.[p.userId] || 0) > 0
                    ? `${p.finishedCount}/4 · ${state.timeoutCounts[p.userId]}/3 missed`
                    : `${p.finishedCount}/4 Home`}
              </span>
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
