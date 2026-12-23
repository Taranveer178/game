import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Timer } from 'lucide-react';
import { isFirebaseConfigured } from '../../services/firebase';
import * as store from '../../services/platformStore';

const GRID_W = 28;
const GRID_H = 20;
const CELL = 20;
const OPPOSITE = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };

function randomFood(snakes) {
  const occupied = new Set();
  snakes.forEach((snake) => snake.body.forEach((segment) => occupied.add(`${segment.x},${segment.y}`)));
  for (let i = 0; i < 150; i++) {
    const x = Math.floor(Math.random() * GRID_W);
    const y = Math.floor(Math.random() * GRID_H);
    if (!occupied.has(`${x},${y}`)) {
      return { x, y, type: Math.random() < 0.2 ? 'golden' : 'normal', value: Math.random() < 0.2 ? 25 : 10 };
    }
  }
  return { x: 14, y: 10, type: 'normal', value: 10 };
}

function createInitialState(players) {
  const spawns = [
    { body: [{ x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }], dir: 'RIGHT', color: '#ef4444' },
    { body: [{ x: 23, y: 15 }, { x: 24, y: 15 }, { x: 25, y: 15 }], dir: 'LEFT', color: '#0284c7' },
    { body: [{ x: 23, y: 4 }, { x: 24, y: 4 }, { x: 25, y: 4 }], dir: 'LEFT', color: '#16a34a' },
    { body: [{ x: 4, y: 15 }, { x: 3, y: 15 }, { x: 2, y: 15 }], dir: 'RIGHT', color: '#eab308' },
  ];
  const snakes = players.map((player, index) => {
    const spawn = spawns[index % spawns.length];
    return {
      userId: player.userId,
      username: player.username,
      isBot: player.isBot,
      color: spawn.color,
      body: spawn.body.map((segment) => ({ ...segment })),
      dir: spawn.dir,
      nextDir: spawn.dir,
      score: 0,
      alive: true,
      grow: 0,
    };
  });
  return {
    snakes,
    foods: [randomFood(snakes), randomFood(snakes)],
    endsAt: Date.now() + 60000,
    finished: false,
    winnerId: null,
    revision: 0,
    matchId: `${players[0]?.userId || 'match'}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  };
}

function advanceSnakeState(state, inputs = {}) {
  const next = structuredClone(state);

  for (const snake of next.snakes) {
    if (snake.alive && !snake.isBot && inputs[snake.userId] && OPPOSITE[snake.dir] !== inputs[snake.userId]) {
      snake.nextDir = inputs[snake.userId];
    }
  }

  for (const snake of next.snakes) {
    if (!snake.alive || !snake.isBot) continue;
    const head = snake.body[0];
    const target = next.foods[0];
    const candidates = ['UP', 'DOWN', 'LEFT', 'RIGHT'].filter((direction) => OPPOSITE[snake.dir] !== direction);
    const safeDirections = candidates.filter((direction) => {
      const x = head.x + (direction === 'RIGHT' ? 1 : direction === 'LEFT' ? -1 : 0);
      const y = head.y + (direction === 'DOWN' ? 1 : direction === 'UP' ? -1 : 0);
      if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return false;
      return !next.snakes.some((other) => other.alive && other.body.some((segment) => segment.x === x && segment.y === y));
    });
    if (safeDirections.length) {
      safeDirections.sort((a, b) => {
        const ax = head.x + (a === 'RIGHT' ? 1 : a === 'LEFT' ? -1 : 0);
        const ay = head.y + (a === 'DOWN' ? 1 : a === 'UP' ? -1 : 0);
        const bx = head.x + (b === 'RIGHT' ? 1 : b === 'LEFT' ? -1 : 0);
        const by = head.y + (b === 'DOWN' ? 1 : b === 'UP' ? -1 : 0);
        return Math.abs(ax - target.x) + Math.abs(ay - target.y) - (Math.abs(bx - target.x) + Math.abs(by - target.y));
      });
      snake.nextDir = safeDirections[0];
    }
  }

  for (const snake of next.snakes) {
    if (!snake.alive) continue;
    snake.dir = snake.nextDir;
    const head = snake.body[0];
    const newHead = {
      x: head.x + (snake.dir === 'RIGHT' ? 1 : snake.dir === 'LEFT' ? -1 : 0),
      y: head.y + (snake.dir === 'DOWN' ? 1 : snake.dir === 'UP' ? -1 : 0),
    };
    if (newHead.x < 0 || newHead.x >= GRID_W || newHead.y < 0 || newHead.y >= GRID_H) {
      snake.alive = false;
      continue;
    }
    const hitBody = next.snakes.some(
      (other) => other.alive && other.body.some((segment) => segment.x === newHead.x && segment.y === newHead.y)
    );
    if (hitBody) {
      snake.alive = false;
      continue;
    }
    snake.body.unshift(newHead);
    const foodIndex = next.foods.findIndex((food) => food.x === newHead.x && food.y === newHead.y);
    if (foodIndex !== -1) {
      snake.score += next.foods[foodIndex].value;
      snake.grow += 1;
      next.foods.splice(foodIndex, 1);
      next.foods.push(randomFood(next.snakes));
    }
    if (snake.grow > 0) snake.grow -= 1;
    else snake.body.pop();
  }

  const seconds = Math.max(0, Math.ceil((next.endsAt - Date.now()) / 1000));
  const alive = next.snakes.filter((snake) => snake.alive);
  if (alive.length <= 1 || seconds === 0) {
    const ranking = [...next.snakes].sort((a, b) => (
      a.alive !== b.alive ? (a.alive ? -1 : 1) : b.score - a.score
    ));
    next.finished = true;
    next.winnerId = ranking[0]?.userId || null;
  }
  return next;
}

function drawState(canvas, state) {
  if (!canvas || !state) return;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fffdf5';
  context.fillRect(0, 0, GRID_W * CELL, GRID_H * CELL);
  context.strokeStyle = 'rgba(51,65,85,0.12)';
  for (let x = 0; x <= GRID_W; x++) {
    context.beginPath();
    context.moveTo(x * CELL, 0);
    context.lineTo(x * CELL, GRID_H * CELL);
    context.stroke();
  }
  for (let y = 0; y <= GRID_H; y++) {
    context.beginPath();
    context.moveTo(0, y * CELL);
    context.lineTo(GRID_W * CELL, y * CELL);
    context.stroke();
  }
  for (const food of state.foods) {
    context.fillStyle = food.type === 'golden' ? '#eab308' : '#fb7185';
    context.beginPath();
    context.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, food.type === 'golden' ? 7 : 5.5, 0, Math.PI * 2);
    context.fill();
  }
  for (const snake of state.snakes) {
    if (!snake.alive) continue;
    snake.body.forEach((segment, index) => {
      context.fillStyle = snake.color;
      context.globalAlpha = index === 0 ? 1 : 0.85;
      context.beginPath();
      context.roundRect(segment.x * CELL + 2, segment.y * CELL + 2, CELL - 4, CELL - 4, 7);
      context.fill();
      context.globalAlpha = 1;
    });
  }
}

export default function SnakeArena({ room, currentUserId, onMatchEnd }) {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);
  const roomRef = useRef(room);
  const endedRef = useRef(false);
  const reportedResult = useRef(false);
  const syncInProgress = useRef(false);
  const lastSyncAt = useRef(0);
  const directionSent = useRef(null);
  const onMatchEndRef = useRef(onMatchEnd);
  const [hud, setHud] = useState({ snakes: [], seconds: 60 });
  const [gameError, setGameError] = useState('');
  const isLiveMatch = isFirebaseConfigured && !room.vsBot;
  const isHost = room.players[0]?.userId === currentUserId;
  const waitingForPlayers = isLiveMatch && room.players.length < room.minPlayers;

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    onMatchEndRef.current = onMatchEnd;
  }, [onMatchEnd]);

  useEffect(() => {
    if (!isLiveMatch || !room.gameState) return;
    if (
      !isHost ||
      !stateRef.current ||
      (!syncInProgress.current && room.gameState.revision > stateRef.current.revision)
    ) {
      stateRef.current = room.gameState;
    }
    const state = stateRef.current;
    drawState(canvasRef.current, state);
    setHud({
      snakes: state.snakes.map((snake) => ({ ...snake })),
      seconds: Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000)),
    });
  }, [isHost, isLiveMatch, room.gameState]);

  useEffect(() => {
    endedRef.current = false;
    reportedResult.current = false;
    directionSent.current = null;
    const canStart = !isLiveMatch || room.players.length >= room.minPlayers;
    const initialState = canStart ? createInitialState(room.players) : null;

    if (isLiveMatch) {
      stateRef.current = room.gameState || (isHost ? initialState : null);
      if (!room.gameState && isHost && initialState) {
        store.initializeSnakeGame(room.id, currentUserId, initialState)
          .then((savedState) => { stateRef.current = savedState; })
          .catch((error) => setGameError(error.message || 'Unable to start the Snake match'));
      }
    } else {
      stateRef.current = initialState;
    }

    const sendDirection = (direction) => {
      const me = stateRef.current?.snakes.find((snake) => snake.userId === currentUserId);
      if (!me || OPPOSITE[me.dir] === direction || directionSent.current === direction) return;
      directionSent.current = direction;
      if (isLiveMatch) {
        store.setSnakeDirection(room.id, currentUserId, direction)
          .catch((error) => setGameError(error.message || 'Unable to send your move'));
      } else {
        me.nextDir = direction;
      }
    };

    const handleKey = (event) => {
      const directions = {
        ArrowUp: 'UP', w: 'UP', W: 'UP',
        ArrowDown: 'DOWN', s: 'DOWN', S: 'DOWN',
        ArrowLeft: 'LEFT', a: 'LEFT', A: 'LEFT',
        ArrowRight: 'RIGHT', d: 'RIGHT', D: 'RIGHT',
      };
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      sendDirection(direction);
    };
    window.addEventListener('keydown', handleKey);

    const interval = setInterval(() => {
      if (waitingForPlayers) return;
      const current = stateRef.current;
      if (!current || endedRef.current) return;
      if (isLiveMatch && !isHost) return;

      const next = current.finished
        ? current
        : advanceSnakeState(current, roomRef.current.snakeInputs || {});
      stateRef.current = next;
      drawState(canvasRef.current, next);
      const seconds = Math.max(0, Math.ceil((next.endsAt - Date.now()) / 1000));
      setHud({ snakes: next.snakes.map((snake) => ({ ...snake })), seconds });

      if (next.finished && !isLiveMatch) {
        endedRef.current = true;
        const winner = next.snakes.find((snake) => snake.userId === next.winnerId);
        if (!reportedResult.current) {
          reportedResult.current = true;
          onMatchEndRef.current({
            didWin: winner?.userId === currentUserId,
            isDraw: false,
            summary: `${winner?.username || 'A player'} won Neon Snake Battle (${winner?.score || 0} pts)`,
            matchId: next.matchId,
          });
        }
      }

      if (isLiveMatch && isHost && (Date.now() - lastSyncAt.current >= 250 || next.finished) && !syncInProgress.current) {
        syncInProgress.current = true;
        lastSyncAt.current = Date.now();
        const expectedRevision = next.revision || 0;
        store.publishSnakeGameState(room.id, currentUserId, expectedRevision, next)
          .then((savedState) => {
            if (stateRef.current) stateRef.current.revision = savedState.revision;
            if (savedState.finished) endedRef.current = true;
          })
          .catch((error) => setGameError(error.message || 'Unable to sync the match'))
          .finally(() => { syncInProgress.current = false; });
      }
    }, 125);

    return () => {
      window.removeEventListener('keydown', handleKey);
      clearInterval(interval);
    };
  }, [currentUserId, isHost, isLiveMatch, room.id, room.minPlayers, room.players.length, waitingForPlayers]);

  useEffect(() => {
    if (!isLiveMatch || !room.gameState?.finished || reportedResult.current) return;
    reportedResult.current = true;
    const winner = room.gameState.snakes.find((snake) => snake.userId === room.gameState.winnerId);
    onMatchEnd({
      didWin: winner?.userId === currentUserId,
      isDraw: false,
      summary: room.gameState.forfeitedUserId
        ? `${winner?.username || 'A player'} won Neon Snake Battle by forfeit!`
        : `${winner?.username || 'A player'} won Neon Snake Battle (${winner?.score || 0} pts)`,
      matchId: room.gameState.matchId,
    });
  }, [currentUserId, isLiveMatch, onMatchEnd, room.gameState]);

  const steer = (direction) => {
    const me = stateRef.current?.snakes.find((snake) => snake.userId === currentUserId);
    if (!me || OPPOSITE[me.dir] === direction || directionSent.current === direction) return;
    directionSent.current = direction;
    if (isLiveMatch) {
      store.setSnakeDirection(room.id, currentUserId, direction)
        .catch((error) => setGameError(error.message || 'Unable to send your move'));
    } else {
      me.nextDir = direction;
    }
  };

  return (
    <div className="flex flex-col items-center gap-5">
      {waitingForPlayers && <p className="text-sm text-sky-700">Waiting for another player to join…</p>}
      {isLiveMatch && !waitingForPlayers && !room.gameState && (
        <p className="text-sm text-slate-400">Waiting for the room host to start the match…</p>
      )}
      {gameError && <p role="alert" className="text-sm text-rose-700">{gameError}</p>}
      {room.gameState?.finished && (
        <p className="text-sm font-semibold text-amber-800">
          {room.gameState.snakes.find((snake) => snake.userId === room.gameState.winnerId)?.username || 'A player'} won Neon Snake Battle.
        </p>
      )}
      <div className="w-full flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2.5">
          {hud.snakes.map((snake) => (
            <div key={snake.userId} className={`glass-card px-3 py-1.5 flex items-center gap-2 ${!snake.alive ? 'opacity-45' : ''}`}>
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: snake.color }} />
              <span className="text-xs font-semibold">{snake.username}</span>
              <span className="text-xs font-bold text-amber-800">{snake.score}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-yellow-100 border border-yellow-300 text-xs font-bold">
          <Timer className="w-4 h-4 text-amber-700" /> {hud.seconds}s
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={GRID_W * CELL}
        height={GRID_H * CELL}
        className="rounded-2xl border-4 border-slate-200 max-w-full h-auto"
      />

      <div className="flex flex-col items-center gap-1.5 sm:hidden">
        <button onClick={() => steer('UP')} disabled={waitingForPlayers} className="btn-secondary p-3"><ArrowUp className="w-5 h-5" /></button>
        <div className="flex gap-2">
          <button onClick={() => steer('LEFT')} disabled={waitingForPlayers} className="btn-secondary p-3"><ArrowLeft className="w-5 h-5" /></button>
          <button onClick={() => steer('DOWN')} disabled={waitingForPlayers} className="btn-secondary p-3"><ArrowDown className="w-5 h-5" /></button>
          <button onClick={() => steer('RIGHT')} disabled={waitingForPlayers} className="btn-secondary p-3"><ArrowRight className="w-5 h-5" /></button>
        </div>
      </div>
      <p className="text-xs text-slate-400 hidden sm:block">Use Arrow Keys or WASD to steer. Golden orbs = +25 pts!</p>
    </div>
  );
}
