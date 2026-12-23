import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';

const getPt = (canvas: HTMLCanvasElement, clientX: number, clientY: number, W: number, H: number) => {
  const r = canvas.getBoundingClientRect();
  return { x: ((clientX - r.left) / Math.max(1, r.width)) * W, y: ((clientY - r.top) / Math.max(1, r.height)) * H };
};

/* ============================================================
   16. HEX SPREAD (hex_conquer_2p)
   Clone (1 step) or Jump (2 steps) & flip neighboring enemy tiles!
   ============================================================ */
export const HexSpread2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const N = 6;
  const initBoard = () => {
    const b = Array(N * N).fill(0);
    b[0] = 2; b[N - 1] = 2;
    b[N * (N - 1)] = 1; b[N * N - 1] = 1;
    return b;
  };
  const [board, setBoard] = useState<number[]>(initBoard);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [sel, setSel] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  const count = (b: number[]) => ({
    p1: b.filter((v) => v === 1).length,
    p2: b.filter((v) => v === 2).length,
    empty: b.filter((v) => v === 0).length,
  });

  useEffect(() => {
    setBoard(initBoard());
    setTurn(1); setSel(null); setDone(false);
    onScoreChange(2, 2, 'Blue: Tap Tile to Clone or Jump!');
  }, [roundKey, onScoreChange]);

  const applyMove = (b: number[], from: number, to: number, p: 1 | 2) => {
    const fx = from % N; const fy = Math.floor(from / N);
    const tx = to % N; const ty = Math.floor(to / N);
    const d = Math.max(Math.abs(tx - fx), Math.abs(ty - fy));
    const nb = [...b];
    if (d === 2) nb[from] = 0;
    nb[to] = p;
    const foe = p === 1 ? 2 : 1;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = tx + dx; const ny = ty + dy;
        if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
        if (nb[ny * N + nx] === foe) nb[ny * N + nx] = p;
      }
    }
    return nb;
  };

  const getMoves = (b: number[], p: 1 | 2) => {
    const moves: { from: number; to: number; gain: number }[] = [];
    const foe = p === 1 ? 2 : 1;
    b.forEach((v, from) => {
      if (v !== p) return;
      const fx = from % N; const fy = Math.floor(from / N);
      for (let to = 0; to < N * N; to++) {
        if (b[to] !== 0) continue;
        const tx = to % N; const ty = Math.floor(to / N);
        const d = Math.max(Math.abs(tx - fx), Math.abs(ty - fy));
        if (d < 1 || d > 2) continue;
        let flips = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = tx + dx; const ny = ty + dy;
          if (nx >= 0 && nx < N && ny >= 0 && ny < N && b[ny * N + nx] === foe) flips++;
        }
        moves.push({ from, to, gain: flips + (d === 1 ? 1 : 0) });
      }
    });
    return moves;
  };

  const endCheck = (nb: number[], nextTurn: 1 | 2) => {
    const c = count(nb);
    onScoreChange(c.p1, c.p2, `${nextTurn === 1 ? 'Blue' : 'Red'} Turn!`);
    if (c.empty === 0 || c.p1 === 0 || c.p2 === 0 || getMoves(nb, nextTurn).length === 0) {
      setDone(true);
      const w: 1 | 2 | 'draw' = c.p1 > c.p2 ? 1 : c.p2 > c.p1 ? 2 : 'draw';
      onGameOver(w, w === 'draw' ? 'Tie Colony!' : `${w === 1 ? 'Blue' : 'Red'} Dominated the Hex Grid!`, c.p1, c.p2);
      return true;
    }
    return false;
  };

  const handleCell = (idx: number) => {
    if (done || (turn === 2 && mode === 'vs_cpu')) return;
    audio.unlock();
    if (board[idx] === turn) {
      setSel(idx);
      audio.playUiClick();
      return;
    }
    if (sel !== null && board[idx] === 0) {
      const d = Math.max(Math.abs((idx % N) - (sel % N)), Math.abs(Math.floor(idx / N) - Math.floor(sel / N)));
      if (d === 1 || d === 2) {
        const nb = applyMove(board, sel, idx, turn);
        setBoard(nb); setSel(null);
        audio.playBounce();
        const next: 1 | 2 = turn === 1 ? 2 : 1;
        if (endCheck(nb, next)) return;
        setTurn(next);
        if (next === 2 && mode === 'vs_cpu') {
          setTimeout(() => {
            const ms = getMoves(nb, 2).sort((a, b) => b.gain - a.gain);
            if (!ms.length) return;
            const pick = ms[0];
            const nb2 = applyMove(nb, pick.from, pick.to, 2);
            setBoard(nb2);
            audio.playBounce();
            if (!endCheck(nb2, 1)) setTurn(1);
          }, 420);
        }
      }
    }
  };

  const c = count(board);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU SWARM"
      topControls={<div className="w-full text-center font-display font-bold text-rose-400 text-sm">RED {c.p2} TILES {turn === 2 ? '· YOUR TURN' : ''}</div>}
      bottomControls={<div className="w-full text-center font-display font-bold text-sky-400 text-sm">BLUE {c.p1} TILES {turn === 1 ? '· YOUR TURN' : ''}</div>}
      centerContent={
        <div className="h-full max-w-full aspect-square bg-[#1E293B] rounded-3xl border-[4px] border-zinc-950 p-2 grid grid-cols-6 gap-1.5 shadow-[0_6px_0_#111]">
          {board.map((v, idx) => {
            const isSel = sel === idx;
            const x = idx % N; const y = Math.floor(idx / N);
            const dist = sel !== null ? Math.max(Math.abs(x - (sel % N)), Math.abs(y - Math.floor(sel / N))) : 99;
            const cloneHint = v === 0 && dist === 1;
            const jumpHint = v === 0 && dist === 2;
            return (
              <button
                key={idx}
                type="button"
                onPointerDown={(e) => { e.preventDefault(); handleCell(idx); }}
                className={`rounded-2xl border-[3px] flex items-center justify-center font-black text-xl cursor-pointer transition-transform ${
                  v === 1 ? 'bg-sky-400 border-zinc-950 text-zinc-950'
                    : v === 2 ? 'bg-rose-500 border-zinc-950 text-white'
                    : cloneHint ? 'bg-emerald-500/35 border-emerald-400'
                    : jumpHint ? 'bg-amber-400/25 border-amber-400'
                    : 'bg-slate-800 border-slate-700'
                } ${isSel ? 'ring-4 ring-yellow-300 scale-105' : ''}`}
              >
                {v === 1 ? '●' : v === 2 ? '◆' : ''}
              </button>
            );
          })}
        </div>
      }
    />
  );
};

/* ============================================================
   17. PORTAL RALLY (portal_pong_2p)
   Paddle duel with two live warp portals players can slide!
   ============================================================ */
export const PortalRally2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  const audioRef = useRef(audio);
  const onScoreRef = useRef(onScoreChange);
  const onGameOverRef = useRef(onGameOver);
  modeRef.current = mode; audioRef.current = audio; onScoreRef.current = onScoreChange; onGameOverRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = 440; const H = 660;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let p1X = W / 2; let p2X = W / 2;
    const g1 = { x: 110, y: H / 2 + 125 }; // Orange warp
    const g2 = { x: 330, y: H / 2 - 125 }; // Purple warp
    const ball = { x: W / 2, y: H / 2, vx: 185, vy: 280, warpCd: 0 };
    let s1 = 0; let s2 = 0; let done = false;
    onScoreRef.current(0, 0, 'Drag Paddle + Move Your Warp Portal!');

    const active = new Map<number, 'p1' | 'p2' | 'g1' | 'g2'>();
    const onDown = (e: PointerEvent) => {
      e.preventDefault(); audioRef.current.unlock();
      const pt = getPt(canvas, e.clientX, e.clientY, W, H);
      canvas.setPointerCapture(e.pointerId);
      if (Math.hypot(pt.x - g1.x, pt.y - g1.y) < 42) active.set(e.pointerId, 'g1');
      else if (Math.hypot(pt.x - g2.x, pt.y - g2.y) < 42 && modeRef.current === 'local_2p') active.set(e.pointerId, 'g2');
      else if (pt.y > H / 2) active.set(e.pointerId, 'p1');
      else if (modeRef.current === 'local_2p') active.set(e.pointerId, 'p2');
    };
    const onMove = (e: PointerEvent) => {
      const k = active.get(e.pointerId); if (!k) return; e.preventDefault();
      const pt = getPt(canvas, e.clientX, e.clientY, W, H);
      if (k === 'p1') p1X = Math.max(55, Math.min(W - 55, pt.x));
      if (k === 'p2') p2X = Math.max(55, Math.min(W - 55, pt.x));
      if (k === 'g1') { g1.x = Math.max(48, Math.min(W - 48, pt.x)); g1.y = Math.max(H / 2 + 40, Math.min(H - 110, pt.y)); }
      if (k === 'g2') { g2.x = Math.max(48, Math.min(W - 48, pt.x)); g2.y = Math.max(110, Math.min(H / 2 - 40, pt.y)); }
    };
    const onUp = (e: PointerEvent) => active.delete(e.pointerId);
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);

    let last = performance.now(); let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000); last = now;
      if (!done) {
        ball.warpCd = Math.max(0, ball.warpCd - dt);
        if (modeRef.current === 'vs_cpu') {
          p2X += Math.max(-290 * dt, Math.min(290 * dt, ball.x - p2X));
          p2X = Math.max(55, Math.min(W - 55, p2X));
          g2.x = W / 2 + Math.sin(now * 0.0012) * 140;
        }
        ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        if (ball.x < 18) { ball.x = 18; ball.vx = Math.abs(ball.vx); audioRef.current.playBounce(); }
        if (ball.x > W - 18) { ball.x = W - 18; ball.vx = -Math.abs(ball.vx); audioRef.current.playBounce(); }

        // Warp portals!
        if (ball.warpCd <= 0) {
          if (Math.hypot(ball.x - g1.x, ball.y - g1.y) < 30) {
            ball.x = g2.x; ball.y = g2.y; ball.vx *= 1.08; ball.vy *= 1.08; ball.warpCd = 0.55; audioRef.current.playPowerup();
          } else if (Math.hypot(ball.x - g2.x, ball.y - g2.y) < 30) {
            ball.x = g1.x; ball.y = g1.y; ball.vx *= 1.08; ball.vy *= 1.08; ball.warpCd = 0.55; audioRef.current.playPowerup();
          }
        }

        if (ball.vy > 0 && Math.abs(ball.y - (H - 42)) < 16 && Math.abs(ball.x - p1X) < 58) {
          ball.vy = -Math.min(540, Math.abs(ball.vy) * 1.05); ball.vx = (ball.x - p1X) * 6.2; audioRef.current.playPaddleHit();
        }
        if (ball.vy < 0 && Math.abs(ball.y - 42) < 16 && Math.abs(ball.x - p2X) < 58) {
          ball.vy = Math.min(540, Math.abs(ball.vy) * 1.05); ball.vx = (ball.x - p2X) * 6.2; audioRef.current.playPaddleHit();
        }

        if (ball.y < 8) {
          s1++; audioRef.current.playScore(); ball.x = W / 2; ball.y = H / 2; ball.vx = 175 * (Math.random() < 0.5 ? 1 : -1); ball.vy = 280;
          onScoreRef.current(s1, s2, 'WARP GOAL BLUE!');
          if (s1 >= 5) { done = true; onGameOverRef.current(1, 'Blue Won Portal Rally!', s1, s2); }
        } else if (ball.y > H - 8) {
          s2++; audioRef.current.playScore(); ball.x = W / 2; ball.y = H / 2; ball.vx = 175 * (Math.random() < 0.5 ? 1 : -1); ball.vy = -280;
          onScoreRef.current(s1, s2, 'WARP GOAL RED!');
          if (s2 >= 5) { done = true; onGameOverRef.current(2, 'Red Won Portal Rally!', s1, s2); }
        }
      }

      ctx.fillStyle = '#0B1020'; ctx.fillRect(0, 0, W, H);
      ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke(); ctx.setLineDash([]);

      // Portals
      ([ [g1, '#FB923C'], [g2, '#A855F7'] ] as const).forEach(([g, col]) => {
        ctx.strokeStyle = col; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(g.x, g.y, 26, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = col + '44'; ctx.fill();
      });

      // Paddles
      ctx.fillStyle = '#29B6F6'; ctx.fillRect(p1X - 50, H - 50, 100, 16);
      ctx.fillStyle = '#FF3B30'; ctx.fillRect(p2X - 50, 34, 100, 16);
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(ball.x, ball.y, 12, 0, Math.PI * 2); ctx.fill();

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
    };
  }, [roundKey, flipTopPlayer]);

  return <div className="w-full h-full flex items-center justify-center p-1"><canvas ref={canvasRef} className="h-full max-w-full aspect-[440/660] rounded-3xl border-[4px] border-zinc-950 shadow-[0_8px_0_#111] touch-none" /></div>;
};

/* ============================================================
   18. SLICE MASTER (clock_slice_2p)
   Draw ONE straight line to split the polygon closest to 50/50!
   ============================================================ */
export const SliceMaster2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const SHAPES: [number, number][][] = [
    [[0.2, 0.2], [0.8, 0.2], [0.8, 0.5], [0.55, 0.5], [0.55, 0.85], [0.2, 0.85]], // L-block
    [[0.5, 0.14], [0.82, 0.35], [0.72, 0.82], [0.28, 0.82], [0.18, 0.35]], // Shield
    [[0.18, 0.35], [0.5, 0.15], [0.84, 0.45], [0.65, 0.84], [0.26, 0.78]], // Gem
    [[0.2, 0.2], [0.84, 0.28], [0.7, 0.55], [0.85, 0.82], [0.2, 0.78]], // Banner
  ];

  const [shapeIdx, setShapeIdx] = useState(0);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [res1, setRes1] = useState<number | null>(null);
  const [res2, setRes2] = useState<number | null>(null);
  const [s1, setS1] = useState(0);
  const [s2, setS2] = useState(0);
  const [msg, setMsg] = useState('BLUE: Drag a line to cut 50/50!');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  const shape = SHAPES[shapeIdx % SHAPES.length];

  const pointInPoly = (px: number, py: number, poly: [number, number][]) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0]; const yi = poly[i][1];
      const xj = poly[j][0]; const yj = poly[j][1];
      if (((yi > py) !== (yj > py)) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };

  const computeSplitPct = (x1: number, y1: number, x2: number, y2: number) => {
    let total = 0; let sideA = 0;
    const dx = x2 - x1; const dy = y2 - y1;
    for (let gx = 0; gx < 36; gx++) {
      for (let gy = 0; gy < 36; gy++) {
        const px = (gx + 0.5) / 36; const py = (gy + 0.5) / 36;
        if (pointInPoly(px, py, shape)) {
          total++;
          if ((px - x1) * dy - (py - y1) * dx > 0) sideA++;
        }
      }
    }
    return total ? Math.round((sideA / total) * 1000) / 10 : 50;
  };

  useEffect(() => {
    setShapeIdx(0); setTurn(1); setRes1(null); setRes2(null); setS1(0); setS2(0);
    setMsg('BLUE: Drag a line to cut 50/50!');
    onScoreChange(0, 0, 'Slice Closest to 50.0%!');
  }, [roundKey, onScoreChange]);

  const drawShape = (line?: { x1: number; y1: number; x2: number; y2: number }) => {
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext('2d'); if (!ctx) return;
    const S = 320;
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    shape.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x * S, y * S) : ctx.lineTo(x * S, y * S)));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.stroke();
    if (line) {
      ctx.strokeStyle = turn === 1 ? '#38BDF8' : '#FB7185';
      ctx.lineWidth = 5; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(line.x1, line.y1); ctx.lineTo(line.x2, line.y2); ctx.stroke();
      ctx.setLineDash([]);
    }
  };

  useEffect(() => { drawShape(); }, [shapeIdx, turn]);

  const finishRound = (p1Pct: number, p2Pct: number) => {
    const e1 = Math.abs(p1Pct - 50); const e2 = Math.abs(p2Pct - 50);
    const ns1 = e1 <= e2 ? s1 + 1 : s1;
    const ns2 = e2 < e1 ? s2 + 1 : s2;
    setS1(ns1); setS2(ns2);
    audio.playScore();
    setMsg(`Blue ${p1Pct}% vs Red ${p2Pct}% · ${e1 <= e2 ? 'BLUE +1!' : 'RED +1!'}`);
    onScoreChange(ns1, ns2, `${e1 <= e2 ? 'Blue' : 'Red'} Was Closer!`);
    setTimeout(() => {
      if (ns1 >= 5 || ns2 >= 5) onGameOver(ns1 >= 5 ? 1 : 2, `${ns1 >= 5 ? 'Blue' : 'Red'} Is the Slice Master!`, ns1, ns2);
      else { setShapeIdx((v) => v + 1); setRes1(null); setRes2(null); setTurn(1); setMsg('BLUE: Drag a line to cut 50/50!'); }
    }, 1500);
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (res1 !== null && res2 !== null) return;
    audio.unlock();
    const pt = getPt(e.currentTarget, e.clientX, e.clientY, 320, 320);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const pt = getPt(e.currentTarget, e.clientX, e.clientY, 320, 320);
    dragRef.current.x2 = pt.x; dragRef.current.y2 = pt.y;
    drawShape(dragRef.current);
  };
  const onUp = () => {
    if (!dragRef.current) return;
    const l = dragRef.current; dragRef.current = null;
    if (Math.hypot(l.x2 - l.x1, l.y2 - l.y1) < 35) return;
    const pct = computeSplitPct(l.x1 / 320, l.y1 / 320, l.x2 / 320, l.y2 / 320);
    audio.playDash();
    if (turn === 1) {
      setRes1(pct);
      if (mode === 'vs_cpu') {
        const cpuPct = Math.round((44 + Math.random() * 12) * 10) / 10;
        setRes2(cpuPct);
        finishRound(pct, cpuPct);
      } else {
        setTurn(2); setMsg(`Blue got ${pct}% · RED: Your Cut!`);
      }
    } else {
      setRes2(pct);
      finishRound(res1 ?? 50, pct);
    }
  };

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU LASER CUTTER"
      topControls={<div className="w-full text-center font-display font-bold text-rose-400 text-sm">RED {s2}/5 {res2 !== null ? `(${res2}%)` : ''}</div>}
      bottomControls={<div className="w-full text-center font-display font-bold text-sky-400 text-sm">BLUE {s1}/5 {res1 !== null ? `(${res1}%)` : ''}</div>}
      centerContent={
        <div className="flex flex-col items-center gap-2.5">
          {mode === 'local_2p' && flipTopPlayer && (
            <div className="rotate-180 font-display font-bold text-sm text-amber-300 text-center px-3">{msg}</div>
          )}
          <div className="font-display font-bold text-sm text-amber-300 text-center px-3">{msg}</div>
          <canvas
            ref={canvasRef}
            width={320}
            height={320}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            className="w-[300px] h-[300px] sm:w-[340px] sm:h-[340px] rounded-3xl border-[4px] border-zinc-950 shadow-[0_8px_0_#111] touch-none cursor-crosshair"
          />
        </div>
      }
    />
  );
};

/* ============================================================
   19. GRAPPLE CLIMB (tether_climb_2p)
   Hold to latch overhead pegs & swing with pendulum momentum!
   ============================================================ */
export const GrappleClimb2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const holdRef = useRef({ p1: false, p2: false });
  const modeRef = useRef(mode);
  const audioRef = useRef(audio);
  const onScoreRef = useRef(onScoreChange);
  const onGameOverRef = useRef(onGameOver);
  modeRef.current = mode; audioRef.current = audio; onScoreRef.current = onScoreChange; onGameOverRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const W = 440; const H = 560; const GOAL = 1400;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const makeClimber = (x: number) => ({ x, y: 0, vx: 0, vy: 120, hookY: -1 });
    const c1 = makeClimber(110); const c2 = makeClimber(330);
    let done = false;
    onScoreRef.current(0, 0, 'HOLD to Latch & Swing Upward!');

    let last = performance.now(); let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000); last = now;
      if (!done) {
        if (modeRef.current === 'vs_cpu') holdRef.current.p2 = Math.sin(now * 0.004) > -0.1;

        ([ [c1, holdRef.current.p1, 110], [c2, holdRef.current.p2, 330] ] as const).forEach(([c, hold, laneX]) => {
          if (hold) {
            if (c.hookY < 0) c.hookY = c.y + 130;
            // Pendulum slingshot lift!
            const pull = (c.hookY - c.y) * 4.6;
            c.vy += (pull - 180) * dt;
            c.x = laneX + Math.sin(now * 0.007 + laneX) * 46;
          } else {
            if (c.hookY > 0) { c.vy = Math.max(c.vy, 250); audioRef.current.playJump(); }
            c.hookY = -1;
            c.vy -= 360 * dt;
            c.x += (laneX - c.x) * 4 * dt;
          }
          c.y = Math.max(0, c.y + c.vy * dt);
          if (c.y === 0) c.vy = Math.max(0, c.vy);
        });

        const p1Pct = Math.min(100, Math.round((c1.y / GOAL) * 100));
        const p2Pct = Math.min(100, Math.round((c2.y / GOAL) * 100));
        onScoreRef.current(p1Pct, p2Pct, 'First to 100% Summit!');
        if (c1.y >= GOAL || c2.y >= GOAL) {
          done = true; audioRef.current.playScore();
          onGameOverRef.current(c1.y >= GOAL ? 1 : 2, `${c1.y >= GOAL ? 'Blue' : 'Red'} Reached the Summit!`, p1Pct, p2Pct);
        }
      }

      ctx.fillStyle = '#042F2E'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();

      ([ [c1, '#29B6F6', 0], [c2, '#FF3B30', W / 2] ] as const).forEach(([c, col, ox]) => {
        const camY = c.y - 120;
        // Draw pegs every 130 units
        for (let py = 130; py <= GOAL + 130; py += 130) {
          const sy = H - (py - camY);
          if (sy < -20 || sy > H + 20) continue;
          ctx.fillStyle = '#FACC15';
          ctx.beginPath(); ctx.arc(ox + 110, sy, 8, 0, Math.PI * 2); ctx.fill();
        }
        const goalSy = H - (GOAL - camY);
        if (goalSy > -40 && goalSy < H + 40) {
          ctx.fillStyle = '#22C55E'; ctx.fillRect(ox + 10, goalSy, W / 2 - 20, 14);
        }
        const sy = H - (c.y - camY);
        if (c.hookY > 0) {
          ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(c.x, sy); ctx.lineTo(ox + 110, H - (c.hookY - camY)); ctx.stroke();
        }
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(c.x, sy, 18, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
      });

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [roundKey]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU CLIMBER"
      topControls={<button type="button" onPointerDown={() => { audio.unlock(); holdRef.current.p2 = true; }} onPointerUp={() => { holdRef.current.p2 = false; }} onPointerLeave={() => { holdRef.current.p2 = false; }} onPointerCancel={() => { holdRef.current.p2 = false; }} className="w-full py-4 rounded-2xl bg-[#FF3B30] text-white font-display font-bold border-[3px] border-zinc-950 shadow-[0_4px_0_#111] cursor-pointer touch-none">HOLD TO GRAPPLE & RELEASE!</button>}
      bottomControls={<button type="button" onPointerDown={() => { audio.unlock(); holdRef.current.p1 = true; }} onPointerUp={() => { holdRef.current.p1 = false; }} onPointerLeave={() => { holdRef.current.p1 = false; }} onPointerCancel={() => { holdRef.current.p1 = false; }} className="w-full py-4 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold border-[3px] border-zinc-950 shadow-[0_4px_0_#111] cursor-pointer touch-none">HOLD TO GRAPPLE & RELEASE!</button>}
      centerContent={<canvas ref={canvasRef} className="h-full max-w-full aspect-[440/560] rounded-3xl border-[4px] border-zinc-950 shadow-[0_6px_0_#111]" />}
    />
  );
};

/* ============================================================
   20. ALCHEMY DUEL (color_mix_2p)
   Blend real Cyan / Magenta / Yellow pigments to match target!
   ============================================================ */
export const AlchemyDuel2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const randCol = () => ({ c: Math.round(Math.random() * 100), m: Math.round(Math.random() * 100), y: Math.round(Math.random() * 100) });
  const cmyToRgb = (col: { c: number; m: number; y: number }) =>
    `rgb(${Math.round(255 * (1 - col.c / 100))}, ${Math.round(255 * (1 - col.m / 100))}, ${Math.round(255 * (1 - col.y / 100))})`;
  const matchPct = (a: { c: number; m: number; y: number }, b: { c: number; m: number; y: number }) => {
    const dist = Math.hypot(a.c - b.c, a.m - b.m, a.y - b.y);
    return Math.max(0, Math.round((1 - dist / 173.2) * 100));
  };

  const [target, setTarget] = useState(randCol);
  const [p1Mix, setP1Mix] = useState({ c: 50, m: 50, y: 50 });
  const [p2Mix, setP2Mix] = useState({ c: 50, m: 50, y: 50 });
  const [l1, setL1] = useState(false);
  const [l2, setL2] = useState(false);
  const [s1, setS1] = useState(0);
  const [s2, setS2] = useState(0);
  const [note, setNote] = useState('Mix C/M/Y to match the Target Crystal!');

  useEffect(() => {
    setTarget(randCol()); setP1Mix({ c: 50, m: 50, y: 50 }); setP2Mix({ c: 50, m: 50, y: 50 });
    setL1(false); setL2(false); setS1(0); setS2(0);
    onScoreChange(0, 0, 'First to 4 Exact Brews!');
  }, [roundKey, onScoreChange]);

  const finishRound = (a: typeof p1Mix, b: typeof p2Mix) => {
    const m1 = matchPct(a, target); const m2 = matchPct(b, target);
    const ns1 = m1 >= m2 ? s1 + 1 : s1;
    const ns2 = m2 > m1 ? s2 + 1 : s2;
    setS1(ns1); setS2(ns2); audio.playPowerup();
    setNote(`BLUE ${m1}% vs RED ${m2}% · ${m1 >= m2 ? 'BLUE +1' : 'RED +1'}`);
    onScoreChange(ns1, ns2, `${m1 >= m2 ? 'Blue' : 'Red'} Brewed Closest!`);
    setTimeout(() => {
      if (ns1 >= 4 || ns2 >= 4) onGameOver(ns1 >= 4 ? 1 : 2, `${ns1 >= 4 ? 'Blue' : 'Red'} Master Alchemist!`, ns1, ns2);
      else {
        setTarget(randCol()); setP1Mix({ c: 50, m: 50, y: 50 }); setP2Mix({ c: 50, m: 50, y: 50 });
        setL1(false); setL2(false); setNote('New Potion! Mix C/M/Y & LOCK!');
      }
    }, 1500);
  };

  const lock = (p: 1 | 2) => {
    audio.unlock(); audio.playUiClick();
    if (p === 1 && !l1) {
      setL1(true);
      if (mode === 'vs_cpu') {
        const cpu = {
          c: Math.max(0, Math.min(100, target.c + (Math.random() - 0.5) * 32)),
          m: Math.max(0, Math.min(100, target.m + (Math.random() - 0.5) * 32)),
          y: Math.max(0, Math.min(100, target.y + (Math.random() - 0.5) * 32)),
        };
        setP2Mix(cpu); setL2(true); finishRound(p1Mix, cpu);
      } else if (l2) finishRound(p1Mix, p2Mix);
    } else if (p === 2 && !l2) {
      setL2(true);
      if (l1) finishRound(p1Mix, p2Mix);
    }
  };

  const renderControls = (p: 1 | 2, mix: typeof p1Mix, setMix: React.Dispatch<React.SetStateAction<typeof p1Mix>>, locked: boolean) => (
    <div className="w-full flex items-center gap-2">
      <div className="w-11 h-11 rounded-xl border-[3px] border-zinc-950 shrink-0" style={{ background: cmyToRgb(mix) }} />
      <div className="flex-1 flex flex-col gap-1">
        {(['c', 'm', 'y'] as const).map((ch) => (
          <input
            key={ch}
            type="range"
            min={0}
            max={100}
            value={mix[ch]}
            onChange={(e) => setMix((prev) => ({ ...prev, [ch]: Number(e.target.value) }))}
            className="w-full h-3 cursor-pointer"
            style={{ accentColor: ch === 'c' ? '#06B6D4' : ch === 'm' ? '#EC4899' : '#EAB308' }}
          />
        ))}
      </div>
      <button type="button" onClick={() => lock(p)} disabled={locked} className={`px-4 py-3 rounded-xl font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer disabled:opacity-50 ${p === 1 ? 'bg-[#29B6F6] text-zinc-950' : 'bg-[#FF3B30] text-white'}`}>
        {locked ? 'OK!' : 'LOCK'}
      </button>
    </div>
  );

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU ALCHEMIST"
      topControls={renderControls(2, p2Mix, setP2Mix, l2)}
      bottomControls={renderControls(1, p1Mix, setP1Mix, l1)}
      centerContent={
        <div className="flex flex-col items-center gap-3 p-5 rounded-3xl bg-[#1E1B4B] border-[4px] border-zinc-950 shadow-[0_8px_0_#111] w-72 text-center">
          {mode === 'local_2p' && flipTopPlayer && (
            <>
              <div className="rotate-180 flex flex-col items-center gap-0.5">
                <div className="text-[10px] font-mono text-fuchsia-300 font-bold">TARGET POTION</div>
                <div className="font-display font-bold text-xs text-amber-300">{note}</div>
              </div>
              <div className="w-3/4 h-0.5 bg-white/15 rounded-full" />
            </>
          )}
          <div className="text-xs font-mono text-fuchsia-300 font-bold">TARGET POTION</div>
          <div className="w-28 h-28 rounded-3xl border-[5px] border-white shadow-inner" style={{ background: cmyToRgb(target) }} />
          <div className="font-display font-bold text-xs text-amber-300">{note}</div>
        </div>
      }
    />
  );
};
