import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Timer } from 'lucide-react';

const GRID_W = 28;
const GRID_H = 20;
const CELL = 20;

const OPPOSITE = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };

function randomFood(snakes) {
  const occ = new Set();
  snakes.forEach((s) => s.body.forEach((b) => occ.add(`${b.x},${b.y}`)));
  for (let i = 0; i < 150; i++) {
    const x = Math.floor(Math.random() * GRID_W);
    const y = Math.floor(Math.random() * GRID_H);
    if (!occ.has(`${x},${y}`)) {
      return { x, y, type: Math.random() < 0.2 ? 'golden' : 'normal', value: Math.random() < 0.2 ? 25 : 10 };
    }
  }
  return { x: 14, y: 10, type: 'normal', value: 10 };
}

export default function SnakeArena({ room, currentUserId, onMatchEnd }) {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);
  const endedRef = useRef(false);
  const [hud, setHud] = useState({ snakes: [], seconds: 60 });

  useEffect(() => {
    endedRef.current = false;
    const spawns = [
      { body: [{ x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }], dir: 'RIGHT', color: '#8B5CF6' },
      { body: [{ x: 23, y: 15 }, { x: 24, y: 15 }, { x: 25, y: 15 }], dir: 'LEFT', color: '#06B6D4' },
      { body: [{ x: 23, y: 4 }, { x: 24, y: 4 }, { x: 25, y: 4 }], dir: 'LEFT', color: '#10B981' },
      { body: [{ x: 4, y: 15 }, { x: 3, y: 15 }, { x: 2, y: 15 }], dir: 'RIGHT', color: '#F59E0B' },
    ];

    const snakes = room.players.map((p, i) => {
      const sp = spawns[i % spawns.length];
      return {
        userId: p.userId,
        username: p.username,
        isBot: p.isBot,
        color: sp.color,
        body: sp.body.map((b) => ({ ...b })),
        dir: sp.dir,
        nextDir: sp.dir,
        score: 0,
        alive: true,
        grow: 0,
      };
    });

    const foods = [randomFood(snakes), randomFood(snakes)];
    stateRef.current = { snakes, foods, endsAt: Date.now() + 60000 };

    const handleKey = (e) => {
      const map = {
        ArrowUp: 'UP', w: 'UP', W: 'UP',
        ArrowDown: 'DOWN', s: 'DOWN', S: 'DOWN',
        ArrowLeft: 'LEFT', a: 'LEFT', A: 'LEFT',
        ArrowRight: 'RIGHT', d: 'RIGHT', D: 'RIGHT',
      };
      const dir = map[e.key];
      if (!dir) return;
      e.preventDefault();
      const me = stateRef.current?.snakes.find((s) => s.userId === currentUserId);
      if (me && OPPOSITE[me.dir] !== dir) me.nextDir = dir;
    };
    window.addEventListener('keydown', handleKey);

    const interval = setInterval(() => {
      const st = stateRef.current;
      if (!st || endedRef.current) return;

      // Bot AI steering toward nearest food while avoiding walls
      for (const s of st.snakes) {
        if (!s.alive || !s.isBot) continue;
        const head = s.body[0];
        const target = st.foods[0];
        const candidates = ['UP', 'DOWN', 'LEFT', 'RIGHT'].filter((d) => OPPOSITE[s.dir] !== d);
        const safeDirs = candidates.filter((d) => {
          const nx = head.x + (d === 'RIGHT' ? 1 : d === 'LEFT' ? -1 : 0);
          const ny = head.y + (d === 'DOWN' ? 1 : d === 'UP' ? -1 : 0);
          if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) return false;
          return !st.snakes.some((o) => o.alive && o.body.some((b) => b.x === nx && b.y === ny));
        });
        if (safeDirs.length > 0) {
          safeDirs.sort((a, b) => {
            const ax = head.x + (a === 'RIGHT' ? 1 : a === 'LEFT' ? -1 : 0);
            const ay = head.y + (a === 'DOWN' ? 1 : a === 'UP' ? -1 : 0);
            const bx = head.x + (b === 'RIGHT' ? 1 : b === 'LEFT' ? -1 : 0);
            const by = head.y + (b === 'DOWN' ? 1 : b === 'UP' ? -1 : 0);
            return (Math.abs(ax - target.x) + Math.abs(ay - target.y)) - (Math.abs(bx - target.x) + Math.abs(by - target.y));
          });
          s.nextDir = safeDirs[0];
        }
      }

      // Move snakes
      for (const s of st.snakes) {
        if (!s.alive) continue;
        s.dir = s.nextDir;
        const head = s.body[0];
        const nh = {
          x: head.x + (s.dir === 'RIGHT' ? 1 : s.dir === 'LEFT' ? -1 : 0),
          y: head.y + (s.dir === 'DOWN' ? 1 : s.dir === 'UP' ? -1 : 0),
        };
        if (nh.x < 0 || nh.x >= GRID_W || nh.y < 0 || nh.y >= GRID_H) {
          s.alive = false;
          continue;
        }
        const hitBody = st.snakes.some(
          (o) => o.alive && o.body.some((b) => b.x === nh.x && b.y === nh.y)
        );
        if (hitBody) {
          s.alive = false;
          continue;
        }
        s.body.unshift(nh);
        const fIdx = st.foods.findIndex((f) => f.x === nh.x && f.y === nh.y);
        if (fIdx !== -1) {
          s.score += st.foods[fIdx].value;
          s.grow += 1;
          st.foods.splice(fIdx, 1);
          st.foods.push(randomFood(st.snakes));
        }
        if (s.grow > 0) s.grow -= 1;
        else s.body.pop();
      }

      // Render canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#070b18';
        ctx.fillRect(0, 0, GRID_W * CELL, GRID_H * CELL);

        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        for (let x = 0; x <= GRID_W; x++) {
          ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, GRID_H * CELL); ctx.stroke();
        }
        for (let y = 0; y <= GRID_H; y++) {
          ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(GRID_W * CELL, y * CELL); ctx.stroke();
        }

        for (const f of st.foods) {
          ctx.fillStyle = f.type === 'golden' ? '#FBBF24' : '#F43F5E';
          ctx.beginPath();
          ctx.arc(f.x * CELL + CELL / 2, f.y * CELL + CELL / 2, f.type === 'golden' ? 7 : 5.5, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const s of st.snakes) {
          if (!s.alive) continue;
          s.body.forEach((seg, idx) => {
            ctx.fillStyle = s.color;
            ctx.globalAlpha = idx === 0 ? 1 : 0.85;
            ctx.beginPath();
            ctx.roundRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4, 4);
            ctx.fill();
            ctx.globalAlpha = 1;
          });
        }
      }

      const secs = Math.max(0, Math.ceil((st.endsAt - Date.now()) / 1000));
      setHud({ snakes: st.snakes.map((s) => ({ ...s })), seconds: secs });

      const alive = st.snakes.filter((s) => s.alive);
      if (alive.length <= 1 || secs === 0) {
        endedRef.current = true;
        const sorted = [...st.snakes].sort((a, b) => (a.alive !== b.alive ? (a.alive ? -1 : 1) : b.score - a.score));
        const winner = sorted[0];
        onMatchEnd({
          didWin: winner?.userId === currentUserId,
          isDraw: false,
          summary: `${winner?.username} won Neon Snake Battle (${winner?.score} pts)`,
        });
      }
    }, 125);

    return () => {
      window.removeEventListener('keydown', handleKey);
      clearInterval(interval);
    };
  }, [room.id, currentUserId, onMatchEnd]);

  const steer = (dir) => {
    const me = stateRef.current?.snakes.find((s) => s.userId === currentUserId);
    if (me && OPPOSITE[me.dir] !== dir) me.nextDir = dir;
  };

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="w-full flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2.5">
          {hud.snakes.map((s) => (
            <div key={s.userId} className={`glass-card px-3 py-1.5 flex items-center gap-2 ${!s.alive ? 'opacity-45' : ''}`}>
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: s.color }} />
              <span className="text-xs font-semibold">{s.username}</span>
              <span className="text-xs font-bold text-amber-300">{s.score}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold">
          <Timer className="w-4 h-4 text-cyan-400" /> {hud.seconds}s
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={GRID_W * CELL}
        height={GRID_H * CELL}
        className="rounded-2xl border border-violet-500/30 shadow-neon max-w-full h-auto"
      />

      <div className="flex flex-col items-center gap-1.5 sm:hidden">
        <button onClick={() => steer('UP')} className="btn-secondary p-3"><ArrowUp className="w-5 h-5" /></button>
        <div className="flex gap-2">
          <button onClick={() => steer('LEFT')} className="btn-secondary p-3"><ArrowLeft className="w-5 h-5" /></button>
          <button onClick={() => steer('DOWN')} className="btn-secondary p-3"><ArrowDown className="w-5 h-5" /></button>
          <button onClick={() => steer('RIGHT')} className="btn-secondary p-3"><ArrowRight className="w-5 h-5" /></button>
        </div>
      </div>
      <p className="text-xs text-slate-400 hidden sm:block">Use Arrow Keys or WASD to steer. Golden orbs = +25 pts!</p>
    </div>
  );
}
