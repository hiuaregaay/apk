import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import { PhoneJoystick } from '../../components/PhoneJoystick';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';

const getCanvasPt = (canvas: HTMLCanvasElement, clientX: number, clientY: number, W: number, H: number) => {
  const r = canvas.getBoundingClientRect();
  return { x: ((clientX - r.left) / Math.max(1, r.width)) * W, y: ((clientY - r.top) / Math.max(1, r.height)) * H };
};

/* ============================================================
   11. WIND REGATTA (wind_sail_2p)
   Real tacking speed based on boat angle vs shifting wind!
   ============================================================ */
export const WindRegatta2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const steer = useRef({ p1: 0, p2: 0 });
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
    const W = 440; const H = 560;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let windAng = 0;
    let windTimer = 4.5;
    let buoy = { x: 220, y: 120 };
    const placeBuoy = () => {
      buoy = { x: 65 + Math.random() * (W - 130), y: 75 + Math.random() * (H - 150) };
    };
    const b1 = { x: 140, y: H - 80, ang: -Math.PI / 2, s: 0 };
    const b2 = { x: 300, y: 80, ang: Math.PI / 2, s: 0 };
    let done = false;
    onScoreRef.current(0, 0, 'Sail Across the Wind for Max Speed!');

    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      if (!done) {
        windTimer -= dt;
        if (windTimer <= 0) { windAng += (Math.random() - 0.5) * 1.9; windTimer = 4 + Math.random() * 2; }

        b1.ang += steer.current.p1 * 2.6 * dt;
        if (modeRef.current === 'vs_cpu') {
          const want = Math.atan2(buoy.y - b2.y, buoy.x - b2.x);
          const diff = Math.atan2(Math.sin(want - b2.ang), Math.cos(want - b2.ang));
          b2.ang += Math.max(-2.2, Math.min(2.2, diff * 3.2)) * dt;
        } else {
          b2.ang += steer.current.p2 * 2.6 * dt;
        }

        [b1, b2].forEach((b, idx) => {
          // Sailing physics: heading directly into wind = slow, crosswind/downwind = fast!
          const diff = Math.cos(b.ang - windAng);
          const spd = 62 + Math.max(0.1, (1 + diff) * 0.5) * 95 + Math.abs(Math.sin(b.ang - windAng)) * 45;
          b.x = Math.max(24, Math.min(W - 24, b.x + Math.cos(b.ang) * spd * dt));
          b.y = Math.max(24, Math.min(H - 24, b.y + Math.sin(b.ang) * spd * dt));
          if (Math.hypot(b.x - buoy.x, b.y - buoy.y) < 34) {
            b.s += 1;
            audioRef.current.playCoin();
            onScoreRef.current(b1.s, b2.s, `${idx === 0 ? 'Blue' : 'Red'} Tagged Buoy!`);
            if (b.s >= 3) {
              done = true;
              onGameOverRef.current(idx === 0 ? 1 : 2, `${idx === 0 ? 'Blue' : 'Red'} Won the Regatta!`, b1.s, b2.s);
            } else placeBuoy();
          }
        });
      }

      ctx.fillStyle = '#0369A1';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2;
      // Moving wind streaks
      const wx = Math.cos(windAng); const wy = Math.sin(windAng);
      for (let i = 0; i < 14; i++) {
        const bx = ((i * 79 + now * 0.06 * wx) % W + W) % W;
        const by = ((i * 97 + now * 0.06 * wy) % H + H) % H;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + wx * 28, by + wy * 28); ctx.stroke();
      }

      // Wind compass
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.fillStyle = 'rgba(15,23,42,0.55)';
      ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(windAng);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -12); ctx.lineTo(-8, 0); ctx.lineTo(-14, 12); ctx.closePath(); ctx.fill();
      ctx.restore();

      // Buoy
      ctx.fillStyle = '#FACC15';
      ctx.beginPath(); ctx.arc(buoy.x, buoy.y, 16 + Math.sin(now / 160) * 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.stroke();

      // Boats
      ([ [b1, '#29B6F6'], [b2, '#FF3B30'] ] as const).forEach(([b, col]) => {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.ang);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-14, -12); ctx.lineTo(-18, 0); ctx.lineTo(-14, 12); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5; ctx.stroke();
        // White billowing sail
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath(); ctx.ellipse(2, 0, 5, 13, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [roundKey]);

  const setSteer = (p: 1 | 2, v: number) => {
    audio.unlock();
    if (p === 1) steer.current.p1 = v; else steer.current.p2 = v;
  };

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU CAPTAIN"
      topControls={
        <div className="w-full grid grid-cols-2 gap-3">
          <button type="button" onPointerDown={() => setSteer(2, -1)} onPointerUp={() => setSteer(2, 0)} onPointerLeave={() => setSteer(2, 0)} onPointerCancel={() => setSteer(2, 0)} className="py-3 rounded-2xl bg-[#FF3B30] text-white font-display font-bold border-[3px] border-zinc-950 shadow-[0_3px_0_#111] cursor-pointer touch-none">↺ PORT</button>
          <button type="button" onPointerDown={() => setSteer(2, 1)} onPointerUp={() => setSteer(2, 0)} onPointerLeave={() => setSteer(2, 0)} onPointerCancel={() => setSteer(2, 0)} className="py-3 rounded-2xl bg-[#FF3B30] text-white font-display font-bold border-[3px] border-zinc-950 shadow-[0_3px_0_#111] cursor-pointer touch-none">STARBOARD ↻</button>
        </div>
      }
      bottomControls={
        <div className="w-full grid grid-cols-2 gap-3">
          <button type="button" onPointerDown={() => setSteer(1, -1)} onPointerUp={() => setSteer(1, 0)} onPointerLeave={() => setSteer(1, 0)} onPointerCancel={() => setSteer(1, 0)} className="py-3 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold border-[3px] border-zinc-950 shadow-[0_3px_0_#111] cursor-pointer touch-none">↺ PORT</button>
          <button type="button" onPointerDown={() => setSteer(1, 1)} onPointerUp={() => setSteer(1, 0)} onPointerLeave={() => setSteer(1, 0)} onPointerCancel={() => setSteer(1, 0)} className="py-3 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold border-[3px] border-zinc-950 shadow-[0_3px_0_#111] cursor-pointer touch-none">STARBOARD ↻</button>
        </div>
      }
      centerContent={<canvas ref={canvasRef} className="h-full max-w-full aspect-[440/560] rounded-3xl border-[4px] border-zinc-950 shadow-[0_6px_0_#111]" />}
    />
  );
};

/* ============================================================
   12. SEESAW DUEL (balance_scale_2p)
   Torque & lever-arm physics balance beam duel!
   ============================================================ */
export const SeesawDuel2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [weights, setWeights] = useState<{ pos: number; mass: number; p: 1 | 2 }[]>([]);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [mass, setMass] = useState<1 | 3 | 5>(3);
  const [s1, setS1] = useState(0);
  const [s2, setS2] = useState(0);
  const [done, setDone] = useState(false);
  const [note, setNote] = useState('Tap a beam slot to drop weight!');

  const torque = weights.reduce((acc, w) => acc + w.pos * w.mass, 0);
  const tiltDeg = Math.max(-36, Math.min(36, torque * 1.45));

  useEffect(() => {
    setWeights([]);
    setTurn(1); setMass(3);
    setS1(0); setS2(0);
    setDone(false);
    setNote('Blue Turn: Pick Weight & Drop!');
    onScoreChange(0, 0, 'Keep Torque Under ±20!');
  }, [roundKey, onScoreChange]);

  const dropAt = (pos: number, m: 1 | 3 | 5, p: 1 | 2) => {
    if (done) return;
    audio.unlock();
    audio.playBounce();
    const next = [...weights, { pos, mass: m, p }];
    const newTorque = next.reduce((acc, w) => acc + w.pos * w.mass, 0);
    if (Math.abs(newTorque) >= 22) {
      // Dropper tipped the beam! Rival scores!
      const winner: 1 | 2 = p === 1 ? 2 : 1;
      const ns1 = winner === 1 ? s1 + 1 : s1;
      const ns2 = winner === 2 ? s2 + 1 : s2;
      setS1(ns1); setS2(ns2);
      setWeights([]);
      audio.playExplosion();
      setNote(`${p === 1 ? 'Blue' : 'Red'} TIPPED IT! ${winner === 1 ? 'Blue' : 'Red'} +1`);
      onScoreChange(ns1, ns2, `${winner === 1 ? 'Blue' : 'Red'} Won the Round!`);
      if (ns1 >= 2 || ns2 >= 2) {
        setDone(true);
        onGameOver(winner, `${winner === 1 ? 'Blue' : 'Red'} Mastered Balance!`, ns1, ns2);
      } else setTurn(winner);
      return;
    }
    setWeights(next);
    const nxt: 1 | 2 = p === 1 ? 2 : 1;
    setTurn(nxt);
    setNote(`Torque: ${newTorque > 0 ? '+' : ''}${newTorque} · ${nxt === 1 ? 'Blue' : 'Red'} Turn`);
    if (nxt === 2 && mode === 'vs_cpu') {
      setTimeout(() => {
        const choices = [-4, -3, -2, -1, 1, 2, 3, 4];
        const safe = choices.filter((c) => Math.abs(newTorque + c * 1) < 20);
        const posPick = safe.length ? safe[Math.floor(Math.random() * safe.length)] : 0;
        dropAt(posPick, Math.abs(newTorque) > 10 ? 1 : 3, 2);
      }, 520);
    }
  };

  const slots = [-4, -3, -2, -1, 1, 2, 3, 4];

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU ENGINEER"
      topControls={
        <div className="w-full flex items-center justify-center gap-2">
          {([1, 3, 5] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMass(m)} className={`px-4 py-2 rounded-xl font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer ${mass === m && turn === 2 ? 'bg-[#FF3B30] text-white' : 'bg-slate-700 text-slate-200'}`}>
              {m}kg
            </button>
          ))}
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-center gap-2">
          {([1, 3, 5] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMass(m)} className={`px-4 py-2 rounded-xl font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer ${mass === m && turn === 1 ? 'bg-[#29B6F6] text-zinc-950' : 'bg-slate-700 text-slate-200'}`}>
              {m}kg
            </button>
          ))}
        </div>
      }
      centerContent={
        <div className="w-full max-w-md flex flex-col items-center justify-center gap-4 px-4">
          {mode === 'local_2p' && flipTopPlayer && (
            <div className="rotate-180 text-center font-display font-bold text-sm text-amber-300">{note}</div>
          )}
          <div className="text-center font-display font-bold text-sm text-amber-300">{note}</div>
          <div className="relative w-full h-48 flex items-center justify-center">
            {/* Fulcrum */}
            <div className="absolute bottom-6 w-0 h-0 border-l-[24px] border-r-[24px] border-b-[46px] border-l-transparent border-r-transparent border-b-amber-500" />
            {/* Rotating beam */}
            <div
              className="relative w-full h-6 rounded-xl bg-amber-700 border-[3px] border-zinc-950 transition-transform duration-300 flex items-center justify-between px-2"
              style={{ transform: `rotate(${tiltDeg}deg)` }}
            >
              {slots.map((pos) => {
                const stacked = weights.filter((w) => w.pos === pos);
                return (
                  <button
                    key={pos}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      if (turn === 2 && mode === 'vs_cpu') return;
                      dropAt(pos, mass, turn);
                    }}
                    className="relative w-9 h-12 -mt-6 flex flex-col-reverse items-center cursor-pointer group"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-200/70 mb-1 group-hover:scale-125 transition-transform" />
                    {stacked.map((w, i) => (
                      <span
                        key={i}
                        className={`rounded-md border-2 border-zinc-950 text-[10px] font-black flex items-center justify-center mb-0.5 ${w.p === 1 ? 'bg-sky-400 text-zinc-950' : 'bg-rose-500 text-white'}`}
                        style={{ width: `${16 + w.mass * 3}px`, height: `${14 + w.mass * 2}px` }}
                      >
                        {w.mass}
                      </span>
                    ))}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="text-xs font-mono text-slate-300">LIMIT: ±22 TORQUE · SCORE: BLUE {s1} – {s2} RED</div>
        </div>
      }
    />
  );
};

/* ============================================================
   13. SONAR SUBS (sonar_sub_2p)
   Submarines fade invisible; PING sonar reveals & TORPEDO fires!
   ============================================================ */
export const SonarSubs2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const actRef = useRef<{ ping: (p: 1 | 2) => void; fire: (p: 1 | 2) => void }>({ ping: () => {}, fire: () => {} });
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
    const W = 440; const H = 560;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const p1 = { x: W / 2, y: H - 100, ang: -Math.PI / 2, vis: 1.5, cd: 0 };
    const p2 = { x: W / 2, y: 100, ang: Math.PI / 2, vis: 1.5, cd: 0 };
    const rings: { x: number; y: number; r: number; col: string }[] = [];
    const torps: { x: number; y: number; vx: number; vy: number; owner: 1 | 2 }[] = [];
    let s1 = 0; let s2 = 0; let done = false; let cpuPing = 1.4;

    actRef.current.ping = (p) => {
      const sub = p === 1 ? p1 : p2;
      const foe = p === 1 ? p2 : p1;
      rings.push({ x: sub.x, y: sub.y, r: 10, col: p === 1 ? '#38BDF8' : '#FB7185' });
      foe.vis = 1.8;
      sub.vis = 1.0;
      audioRef.current.playPowerup();
    };
    actRef.current.fire = (p) => {
      const sub = p === 1 ? p1 : p2;
      if (sub.cd > 0 || done) return;
      sub.cd = 0.65;
      torps.push({ x: sub.x, y: sub.y, vx: Math.cos(sub.ang) * 340, vy: Math.sin(sub.ang) * 340, owner: p });
      audioRef.current.playShoot();
    };
    onScoreRef.current(0, 0, 'PING to Reveal Rival Sub!');

    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      if (!done) {
        p1.cd = Math.max(0, p1.cd - dt); p2.cd = Math.max(0, p2.cd - dt);
        p1.vis = Math.max(0.18, p1.vis - dt * 0.7); p2.vis = Math.max(0.12, p2.vis - dt * 0.7);

        if (Math.hypot(joy1.current.x, joy1.current.y) > 0.12) {
          p1.x = Math.max(24, Math.min(W - 24, p1.x + joy1.current.x * 130 * dt));
          p1.y = Math.max(H / 2 + 20, Math.min(H - 24, p1.y + joy1.current.y * 130 * dt));
          p1.ang = Math.atan2(joy1.current.y, joy1.current.x);
        }
        if (modeRef.current === 'vs_cpu') {
          p2.x = W / 2 + Math.sin(now * 0.0009) * 145;
          p2.ang = Math.atan2(p1.y - p2.y, p1.x - p2.x);
          cpuPing -= dt;
          if (cpuPing <= 0) { actRef.current.fire(2); cpuPing = 1.9; }
        } else if (Math.hypot(joy2.current.x, joy2.current.y) > 0.12) {
          p2.x = Math.max(24, Math.min(W - 24, p2.x + joy2.current.x * 130 * dt));
          p2.y = Math.max(24, Math.min(H / 2 - 20, p2.y + joy2.current.y * 130 * dt));
          p2.ang = Math.atan2(joy2.current.y, joy2.current.x);
        }

        for (let i = rings.length - 1; i >= 0; i--) {
          rings[i].r += 340 * dt;
          if (rings[i].r > 520) rings.splice(i, 1);
        }
        for (let i = torps.length - 1; i >= 0; i--) {
          const t = torps[i];
          t.x += t.vx * dt; t.y += t.vy * dt;
          const foe = t.owner === 1 ? p2 : p1;
          if (Math.hypot(t.x - foe.x, t.y - foe.y) < 26) {
            if (t.owner === 1) s1++; else s2++;
            foe.vis = 2.0;
            audioRef.current.playExplosion();
            torps.splice(i, 1);
            onScoreRef.current(s1, s2, `${t.owner === 1 ? 'Blue' : 'Red'} Torpedo Hit!`);
            if (s1 >= 3 || s2 >= 3) {
              done = true;
              onGameOverRef.current(s1 >= 3 ? 1 : 2, `${s1 >= 3 ? 'Blue' : 'Red'} Sank the Sub!`, s1, s2);
            }
          } else if (t.x < -20 || t.x > W + 20 || t.y < -20 || t.y > H + 20) torps.splice(i, 1);
        }
      }

      ctx.fillStyle = '#042F2E';
      ctx.fillRect(0, 0, W, H);
      // Sonar grid
      ctx.strokeStyle = 'rgba(45,212,191,0.12)';
      ctx.lineWidth = 1.5;
      for (let r = 80; r <= 320; r += 80) { ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2); ctx.stroke(); }

      rings.forEach((rg) => {
        ctx.strokeStyle = rg.col;
        ctx.globalAlpha = Math.max(0, 1 - rg.r / 520);
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.globalAlpha = 1;

      ([ [p1, '#38BDF8'], [p2, '#FB7185'] ] as const).forEach(([s, col]) => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, s.vis);
        ctx.translate(s.x, s.y); ctx.rotate(s.ang);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#FEF08A'; ctx.fillRect(14, -2, 10, 4);
        ctx.restore();
      });

      torps.forEach((t) => {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.arc(t.x, t.y, 5, 0, Math.PI * 2); ctx.fill();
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
      cpuLabel="CPU SUBMARINE"
      topControls={
        <>
          <PhoneJoystick colorHex="#FF3B30" label="STEER" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <div className="flex gap-2">
            <button type="button" onPointerDown={() => actRef.current.ping(2)} className="px-4 py-3 rounded-xl bg-teal-400 text-zinc-950 font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">PING</button>
            <button type="button" onPointerDown={() => actRef.current.fire(2)} className="px-4 py-3 rounded-xl bg-[#FF3B30] text-white font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">FIRE</button>
          </div>
        </>
      }
      bottomControls={
        <>
          <PhoneJoystick colorHex="#29B6F6" label="STEER" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <div className="flex gap-2">
            <button type="button" onPointerDown={() => actRef.current.ping(1)} className="px-4 py-3 rounded-xl bg-teal-400 text-zinc-950 font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">PING</button>
            <button type="button" onPointerDown={() => actRef.current.fire(1)} className="px-4 py-3 rounded-xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">FIRE</button>
          </div>
        </>
      }
      centerContent={<canvas ref={canvasRef} className="h-full max-w-full aspect-[440/560] rounded-3xl border-[4px] border-zinc-950 shadow-[0_6px_0_#111]" />}
    />
  );
};

/* ============================================================
   14. BEAT SAFE (sound_lock_2p)
   Crack rotating safe dials by finding the secret sweet-spot angle!
   ============================================================ */
export const BeatSafe2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const randTarget = () => Math.floor(Math.random() * 12) * 30;
  const [t1, setT1] = useState(randTarget);
  const [t2, setT2] = useState(randTarget);
  const [a1, setA1] = useState(0);
  const [a2, setA2] = useState(0);
  const [s1, setS1] = useState(0);
  const [s2, setS2] = useState(0);
  const [done, setDone] = useState(false);

  const angDist = (a: number, b: number) => {
    const d = Math.abs((a - b) % 360);
    return Math.min(d, 360 - d);
  };

  useEffect(() => {
    setT1(randTarget()); setT2(randTarget());
    setA1(0); setA2(0); setS1(0); setS2(0); setDone(false);
    onScoreChange(0, 0, 'Tune the Dial to Green & CRACK!');
  }, [roundKey, onScoreChange]);

  const a2Ref = useRef(a2);
  const s1Ref = useRef(s1);
  const s2Ref = useRef(s2);
  const t2Ref = useRef(t2);
  a2Ref.current = a2;
  s1Ref.current = s1;
  s2Ref.current = s2;
  t2Ref.current = t2;

  useEffect(() => {
    if (mode !== 'vs_cpu' || done) return;
    const id = setInterval(() => {
      const next = (a2Ref.current + 30) % 360;
      setA2(next);
      if (angDist(next, t2Ref.current) <= 15 && Math.random() < 0.45) {
        const ns = s2Ref.current + 1;
        const cs1 = s1Ref.current;
        setS2(ns);
        audio.playScore();
        onScoreChange(cs1, ns, 'CPU Cracked a Vault!');
        if (ns >= 3) {
          setDone(true);
          onGameOver(2, 'CPU Cracked 3 Safes!', cs1, ns);
        } else {
          setT2(randTarget());
        }
      }
    }, 620);
    return () => clearInterval(id);
  }, [mode, done, audio, onScoreChange, onGameOver]);

  const tryCrack = (p: 1 | 2) => {
    if (done) return;
    audio.unlock();
    const cur = p === 1 ? a1 : a2;
    const tgt = p === 1 ? t1 : t2;
    if (angDist(cur, tgt) <= 22) {
      audio.playPowerup();
      if (p === 1) {
        const ns = s1 + 1; setS1(ns); setT1(randTarget());
        onScoreChange(ns, s2, 'BLUE CRACKED SAFE!');
        if (ns >= 3) { setDone(true); onGameOver(1, 'Blue Master Safecracker!', ns, s2); }
      } else {
        const ns = s2 + 1; setS2(ns); setT2(randTarget());
        onScoreChange(s1, ns, 'RED CRACKED SAFE!');
        if (ns >= 3) { setDone(true); onGameOver(2, 'Red Master Safecracker!', s1, ns); }
      }
    } else {
      audio.playHit();
    }
  };

  const renderDial = (p: 1 | 2, ang: number, tgt: number, score: number, flip: boolean) => {
    const d = angDist(ang, tgt);
    const heat = d <= 20 ? '#22C55E' : d <= 60 ? '#FACC15' : '#64748B';
    const col = p === 1 ? '#29B6F6' : '#FF3B30';
    return (
      <div className={`flex flex-col items-center gap-2 p-4 rounded-3xl bg-[#1E1B4B] border-[4px] ${p === 1 ? 'border-sky-400' : 'border-rose-500'} ${flip ? 'rotate-180' : ''}`}>
        <div className="text-xs font-mono font-bold text-white">{p === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED'} · {score}/3 VAULTS</div>
        <div className="relative w-28 h-28 rounded-full border-[6px] flex items-center justify-center bg-slate-900" style={{ borderColor: heat }}>
          <div className="w-3 h-12 rounded-full bg-white origin-bottom -translate-y-4 transition-transform duration-100" style={{ transform: `translateY(-20px) rotate(${ang}deg)` }} />
          <div className="w-6 h-6 rounded-full border-2 border-white" style={{ backgroundColor: heat }} />
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onPointerDown={() => { audio.playUiClick(); p === 1 ? setA1((v) => (v - 30 + 360) % 360) : setA2((v) => (v - 30 + 360) % 360); }} className="px-4 py-2 rounded-xl bg-slate-700 text-white font-bold cursor-pointer">↺</button>
          <button type="button" onPointerDown={() => tryCrack(p)} className="px-5 py-2 rounded-xl font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer" style={{ backgroundColor: heat === '#22C55E' ? '#22C55E' : col, color: '#09090B' }}>
            {heat === '#22C55E' ? 'POP!' : 'TEST'}
          </button>
          <button type="button" onPointerDown={() => { audio.playUiClick(); p === 1 ? setA1((v) => (v + 30) % 360) : setA2((v) => (v + 30) % 360); }} className="px-4 py-2 rounded-xl bg-slate-700 text-white font-bold cursor-pointer">↻</button>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-around gap-3 p-3">
      {renderDial(2, a2, t2, s2, mode === 'local_2p' && flipTopPlayer)}
      {renderDial(1, a1, t1, s1, false)}
    </div>
  );
};

/* ============================================================
   15. FUSE RACE (chain_domino_2p)
   Rotate switch tiles to divert the live spark into rival's TNT!
   ============================================================ */
export const FuseRace2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [tiles, setTiles] = useState<number[]>(() => Array(9).fill(0).map(() => Math.floor(Math.random() * 2)));
  const [spark, setSpark] = useState({ col: 1, row: 2, dir: -1 }); // moves up/down through switches
  const [s1, setS1] = useState(0);
  const [s2, setS2] = useState(0);
  const [done, setDone] = useState(false);
  const tilesRef = useRef(tiles);
  tilesRef.current = tiles;

  useEffect(() => {
    setTiles(Array(9).fill(0).map(() => Math.floor(Math.random() * 2)));
    setSpark({ col: 1, row: 1, dir: Math.random() < 0.5 ? -1 : 1 });
    setS1(0); setS2(0); setDone(false);
    onScoreChange(0, 0, 'Flip Switches to Send Spark at Rival TNT!');
  }, [roundKey, onScoreChange]);

  const sparkRef = useRef(spark);
  const f1Ref = useRef(s1);
  const f2Ref = useRef(s2);
  sparkRef.current = spark;
  f1Ref.current = s1;
  f2Ref.current = s2;

  useEffect(() => {
    if (done) return;
    const id = setInterval(() => {
      const cur = sparkRef.current;
      const sw = tilesRef.current[cur.row * 3 + cur.col];
      let ncol = cur.col;
      let nrow = cur.row;
      let ndir = cur.dir;
      if (sw === 1) {
        ndir = -cur.dir;
        ncol = (cur.col + 1) % 3;
      } else {
        nrow = cur.row + cur.dir;
      }
      if (nrow < 0) {
        const nv = f1Ref.current + 1;
        const cs2 = f2Ref.current;
        setS1(nv);
        setSpark({ col: Math.floor(Math.random() * 3), row: 1, dir: 1 });
        audio.playExplosion();
        onScoreChange(nv, cs2, 'BOOM! Blue Hit Red TNT!');
        if (nv >= 3) {
          setDone(true);
          onGameOver(1, 'Blue Blew Up Red TNT!', nv, cs2);
        }
      } else if (nrow > 2) {
        const nv = f2Ref.current + 1;
        const cs1 = f1Ref.current;
        setS2(nv);
        setSpark({ col: Math.floor(Math.random() * 3), row: 1, dir: -1 });
        audio.playExplosion();
        onScoreChange(cs1, nv, 'BOOM! Red Hit Blue TNT!');
        if (nv >= 3) {
          setDone(true);
          onGameOver(2, 'Red Blew Up Blue TNT!', cs1, nv);
        }
      } else {
        setSpark({ col: ncol, row: nrow, dir: ndir });
      }
    }, 520);
    return () => clearInterval(id);
  }, [done, audio, onScoreChange, onGameOver]);

  const flipTile = (idx: number) => {
    if (done) return;
    audio.unlock();
    audio.playUiClick();
    setTiles((prev) => prev.map((v, i) => (i === idx ? 1 - v : v)));
  };

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU DEMOLITION"
      topControls={<div className="w-full text-center font-display font-bold text-rose-400 text-sm">🧨 RED TNT ({3 - s1} HP)</div>}
      bottomControls={<div className="w-full text-center font-display font-bold text-sky-400 text-sm">🧨 BLUE TNT ({3 - s2} HP)</div>}
      centerContent={
        <div className="flex flex-col items-center gap-2.5">
          {mode === 'local_2p' && flipTopPlayer && (
            <div className="rotate-180 text-xs font-mono text-amber-300 font-bold">TAP SWITCHES: ┃ STRAIGHT · ⇄ BOUNCE!</div>
          )}
          <div className="text-xs font-mono text-amber-300 font-bold">TAP SWITCHES: ┃ STRAIGHT · ⇄ BOUNCE!</div>
          <div className="grid grid-cols-3 gap-2.5 p-3 rounded-3xl bg-[#1F2937] border-[4px] border-zinc-950 shadow-[0_6px_0_#111]">
            {tiles.map((v, idx) => {
              const c = idx % 3; const r = Math.floor(idx / 3);
              const lit = spark.col === c && spark.row === r;
              return (
                <button
                  key={idx}
                  type="button"
                  onPointerDown={(e) => { e.preventDefault(); flipTile(idx); }}
                  className={`w-20 h-20 rounded-2xl border-[3px] flex flex-col items-center justify-center font-black text-3xl cursor-pointer transition-colors ${
                    lit ? 'bg-amber-400 border-white text-zinc-950 scale-105' : v === 0 ? 'bg-slate-800 border-slate-600 text-sky-300' : 'bg-rose-900 border-rose-500 text-amber-300'
                  }`}
                >
                  <span>{lit ? '🔥' : v === 0 ? '┃' : '⇄'}</span>
                </button>
              );
            })}
          </div>
          <div className="text-xs font-mono text-slate-300">
            SPARK HEADING {spark.dir < 0 ? '▲ TOWARD RED' : '▼ TOWARD BLUE'}
          </div>
        </div>
      }
    />
  );
};
