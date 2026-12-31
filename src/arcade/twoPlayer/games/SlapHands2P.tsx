import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

const ComicHand: React.FC<{
  color: string;
  light: string;
  dark: string;
  sleeveColor: string;
  stung?: boolean;
  flipped?: boolean;
  idSuffix: string;
}> = ({ color, light, dark, sleeveColor, stung, flipped, idSuffix }) => {
  const fillMain = stung ? '#FCA5A5' : color;
  return (
    <svg
      viewBox="0 0 140 132"
      className={`w-32 h-32 sm:w-36 sm:h-36 drop-shadow-[0_6px_0_#111111] ${flipped ? 'rotate-180' : ''}`}
    >
      <defs>
        <linearGradient id={`handGrad-${idSuffix}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={stung ? '#FECACA' : light} />
          <stop offset="55%" stopColor={fillMain} />
          <stop offset="100%" stopColor={stung ? '#EF4444' : dark} />
        </linearGradient>
      </defs>

      {/* Wrist jersey sleeve cuff */}
      <rect x="40" y="0" width="60" height="24" rx="6" fill={sleeveColor} stroke="#111111" strokeWidth="5" />
      <rect x="46" y="14" width="48" height="8" rx="3" fill="#FFFFFF" stroke="#111111" strokeWidth="3.5" />

      {/* Expressive glossy comic hand silhouette */}
      <path
        d="M44 22 H96 V60 L110 84 C113 91 104 97 97 91 L89 79 V112 C89 120 77 120 77 112 V80 H71 V118 C71 126 59 126 59 118 V80 H53 V111 C53 119 41 119 41 111 V72 L27 84 C21 89 14 80 20 73 L44 50 Z"
        fill={`url(#handGrad-${idSuffix})`}
        stroke="#111111"
        strokeWidth="5"
        strokeLinejoin="round"
      />

      {/* Palm crease & knuckle shading */}
      <path
        d="M52 54 Q70 64 88 54"
        fill="none"
        stroke="rgba(0,0,0,0.22)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M58 40 Q70 46 82 40"
        fill="none"
        stroke="rgba(255,255,255,0.48)"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Fingernail glossy highlights */}
      <rect x="43" y="101" width="8" height="9" rx="4" fill="rgba(255,255,255,0.65)" />
      <rect x="61" y="108" width="8" height="9" rx="4" fill="rgba(255,255,255,0.65)" />
      <rect x="79" y="102" width="8" height="9" rx="4" fill="rgba(255,255,255,0.65)" />
    </svg>
  );
};

export const SlapHands2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const WIN_SCORE = 5;
  const [attacker, setAttacker] = useState<1 | 2>(1);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [p1Pulling, setP1Pulling] = useState(false);
  const [p2Pulling, setP2Pulling] = useState(false);
  const [slapLunge, setSlapLunge] = useState<1 | 2 | null>(null);
  const [feintFlash, setFeintFlash] = useState<1 | 2 | null>(null);
  const [impactPop, setImpactPop] = useState<{ text: string; col: string } | null>(null);
  const [banner, setBanner] = useState('BLUE ATTACKS · RED PULL BACK!');
  const [lockDefender, setLockDefender] = useState<1 | 2 | null>(null);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);
  const finishedRef = useRef(false);
  const resolvingRef = useRef(false);
  const scoresRef = useRef({ p1: 0, p2: 0 });
  const slapLungeRef = useRef<1 | 2 | null>(null);
  slapLungeRef.current = slapLunge;

  useEffect(() => {
    finishedRef.current = false;
    resolvingRef.current = false;
    scoresRef.current = { p1: 0, p2: 0 };
    setAttacker(1);
    setScores({ p1: 0, p2: 0 });
    setP1Pulling(false);
    setP2Pulling(false);
    setSlapLunge(null);
    setFeintFlash(null);
    setImpactPop(null);
    setLockDefender(null);
    setBanner('BLUE ATTACKS · RED PULL BACK!');
    onScoreChange(0, 0, `First to ${WIN_SCORE} Slaps`);
  }, [roundKey, onScoreChange]);

  const awardPoint = (who: 1 | 2, msg: string) => {
    const prev = scoresRef.current;
    const next = {
      p1: prev.p1 + (who === 1 ? 1 : 0),
      p2: prev.p2 + (who === 2 ? 1 : 0),
    };
    scoresRef.current = next;
    setScores(next);
    setBanner(msg);
    onScoreChange(next.p1, next.p2, `First to ${WIN_SCORE} Slaps`);
    if (next.p1 >= WIN_SCORE) {
      finishedRef.current = true;
      onGameOver(1, 'Blue Has Lightning Hands!', next.p1, next.p2);
    } else if (next.p2 >= WIN_SCORE) {
      finishedRef.current = true;
      onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins Red Hands!' : 'Red Has Lightning Hands!', next.p1, next.p2);
    }
  };

  const handleSlap = (who: 1 | 2) => {
    if (pausedRef.current || finishedRef.current || resolvingRef.current || attacker !== who) return;
    resolvingRef.current = true;
    setSlapLunge(who);
    audio.playDash();

    const defender: 1 | 2 = who === 1 ? 2 : 1;

    window.setTimeout(() => {
      if (finishedRef.current) return;
      const defenderDodged =
        (defender === 2 && p2PullingRef.current) ||
        (defender === 1 && p1PullingRef.current);

      if (defenderDodged) {
        audio.playPaddleHit();
        setBanner('WHIFF! ROLE SWAP!');
        setImpactPop({ text: 'WHIFF!', col: '#38BDF8' });
        setAttacker(defender);
      } else {
        audio.playSlap();
        setImpactPop({ text: 'SLAP!!', col: '#FACC15' });
        awardPoint(who, who === 1 ? 'SLAP! BLUE +1!' : 'SLAP! RED +1!');
      }

      window.setTimeout(() => {
        setSlapLunge(null);
        setImpactPop(null);
        resolvingRef.current = false;
      }, 300);
    }, 175);
  };

  const handleFeint = (who: 1 | 2) => {
    if (pausedRef.current || finishedRef.current || resolvingRef.current || attacker !== who) return;
    setFeintFlash(who);
    audio.playUiClick();
    setBanner('FEINT!');
    window.setTimeout(() => setFeintFlash(null), 200);
  };

  const p1PullingRef = useRef(false);
  const p2PullingRef = useRef(false);
  p1PullingRef.current = p1Pulling;
  p2PullingRef.current = p2Pulling;

  const handlePullBack = (who: 1 | 2) => {
    if (pausedRef.current || finishedRef.current || attacker === who || lockDefender === who) return;
    if (who === 1 && p1Pulling) return;
    if (who === 2 && p2Pulling) return;

    audio.playWoodTap();
    if (who === 1) setP1Pulling(true);
    else setP2Pulling(true);

    window.setTimeout(() => {
      if (who === 1) setP1Pulling(false);
      else setP2Pulling(false);
      if (!slapLungeRef.current && !resolvingRef.current) {
        setLockDefender(who);
        setBanner('FLINCHED! DEFENSE OPEN!');
        window.setTimeout(() => setLockDefender(null), 550);
      }
    }, 340);
  };

  useEffect(() => {
    if (mode !== 'vs_cpu') return;
    const id = window.setInterval(() => {
      if (pausedRef.current || finishedRef.current || resolvingRef.current) return;
      if (attacker === 2) {
        if (Math.random() < 0.25) handleFeint(2);
        else handleSlap(2);
      } else if (slapLunge === 1 && Math.random() < 0.52) {
        handlePullBack(2);
      }
    }, 520);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, attacker, slapLunge]);

  return (
    <div className="w-full h-full max-w-md mx-auto flex flex-col justify-between bg-amber-900 border-[4px] border-zinc-950 rounded-3xl shadow-[0_7px_0_#111111] overflow-hidden select-none">
      {/* TOP P2 RED ZONE */}
      <div
        className={`p-3 sm:p-4 bg-gradient-to-b from-rose-500 to-red-600 border-b-[4px] border-zinc-950 flex flex-col items-center gap-2 ${
          mode === 'local_2p' && flipTopPlayer ? 'rotate-180' : ''
        }`}
      >
        <div className="flex items-center justify-between w-full text-white font-display font-bold text-sm">
          <span>{mode === 'vs_cpu' ? 'CPU HAND' : 'RED (P2)'}</span>
          <span className="px-2.5 py-0.5 rounded-full bg-black/25 border border-black/30">
            {scores.p2} / {WIN_SCORE}
          </span>
        </div>

        {mode === 'local_2p' ? (
          attacker === 2 ? (
            <div className="grid grid-cols-2 gap-2 w-full">
              <button
                onPointerDown={() => handleFeint(2)}
                className="py-3 rounded-2xl bg-amber-300 text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
              >
                FEINT
              </button>
              <button
                onPointerDown={() => handleSlap(2)}
                className="py-3 rounded-2xl bg-white text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
              >
                SLAP!
              </button>
            </div>
          ) : (
            <button
              onPointerDown={() => handlePullBack(2)}
              disabled={lockDefender === 2}
              className={`w-full py-3 rounded-2xl font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer ${
                lockDefender === 2 ? 'bg-zinc-400 text-zinc-700' : 'bg-amber-300 text-zinc-950'
              }`}
            >
              {lockDefender === 2 ? 'FLINCHED!' : 'PULL BACK!'}
            </button>
          )
        ) : (
          <div className="text-xs font-mono font-bold text-white/95 py-2">
            {attacker === 2 ? 'CPU IS WINDING UP...' : 'CPU WAITING TO DODGE'}
          </div>
        )}
      </div>

      {/* CENTER POLISHED WOODEN CAFE TABLETOP */}
      <div
        className={`flex-1 relative flex flex-col items-center justify-center overflow-hidden p-4 bg-gradient-to-b from-amber-200 via-amber-100 to-amber-300 transition-transform duration-75 ${
          impactPop?.text === 'SLAP!!' ? 'scale-[1.03]' : 'scale-100'
        }`}
      >
        {/* Subtle horizontal wood plank seams */}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-evenly opacity-25">
          <div className="h-0.5 bg-amber-900" />
          <div className="h-0.5 bg-amber-900" />
          <div className="h-0.5 bg-amber-900" />
          <div className="h-0.5 bg-amber-900" />
          <div className="h-0.5 bg-amber-900" />
        </div>

        {/* Center arena clash circle mat */}
        <div className="pointer-events-none absolute w-56 h-56 rounded-full border-[4px] border-dashed border-amber-900/25 bg-amber-50/40" />

        {/* Center duel divider */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 bg-[#232A32]/25" />

        {/* Speed lines on lunge */}
        {slapLunge && (
          <div className="pointer-events-none absolute inset-0 flex justify-center gap-12 opacity-60">
            <div className="w-1.5 h-full bg-zinc-950/35" />
            <div className="w-2.5 h-full bg-amber-500/40" />
            <div className="w-1.5 h-full bg-zinc-950/35" />
          </div>
        )}

        {/* Red Top Hand */}
        <div
          className={`z-10 transition-transform duration-150 ${
            p2Pulling
              ? '-translate-y-20 scale-95'
              : slapLunge === 2
              ? 'translate-y-16 scale-115'
              : feintFlash === 2
              ? 'translate-y-6'
              : 'translate-y-0'
          }`}
        >
          <ComicHand
            idSuffix="red"
            color="#EF4444"
            light="#FCA5A5"
            dark="#B91C1C"
            sleeveColor="#7F1D1D"
            stung={slapLunge === 1 && !p2Pulling}
          />
        </div>

        {/* Center Comic Impact Starburst Pop */}
        {impactPop ? (
          <div className="z-30 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none animate-stamp-pop">
            <div
              className={`px-6 py-2 rounded-2xl border-[4px] border-zinc-950 shadow-[0_5px_0_#111111] font-display font-black text-3xl text-zinc-950 -rotate-6 tracking-wide ${
                impactPop.text === 'SLAP!!' ? 'bg-amber-400' : 'bg-sky-400'
              }`}
            >
              {impactPop.text}
            </div>
          </div>
        ) : (
          <div className="z-20 my-1 px-4 py-1.5 rounded-xl bg-white border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] font-display font-bold text-xs sm:text-sm text-zinc-950 text-center">
            {banner}
          </div>
        )}

        {/* Blue Bottom Hand */}
        <div
          className={`z-10 transition-transform duration-150 ${
            p1Pulling
              ? 'translate-y-20 scale-95'
              : slapLunge === 1
              ? '-translate-y-16 scale-115'
              : feintFlash === 1
              ? '-translate-y-6'
              : 'translate-y-0'
          }`}
        >
          <ComicHand
            idSuffix="blue"
            color="#0EA5E9"
            light="#7DD3FC"
            dark="#0369A1"
            sleeveColor="#0C4A6E"
            stung={slapLunge === 2 && !p1Pulling}
            flipped
          />
        </div>
      </div>

      {/* BOTTOM P1 BLUE ZONE */}
      <div className="p-3 sm:p-4 bg-gradient-to-t from-sky-500 to-sky-400 border-t-[4px] border-zinc-950 flex flex-col items-center gap-2">
        {attacker === 1 ? (
          <div className="grid grid-cols-2 gap-2 w-full">
            <button
              onPointerDown={() => handleFeint(1)}
              className="py-3 rounded-2xl bg-amber-300 text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
            >
              FEINT
            </button>
            <button
              onPointerDown={() => handleSlap(1)}
              className="py-3 rounded-2xl bg-white text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
            >
              SLAP!
            </button>
          </div>
        ) : (
          <button
            onPointerDown={() => handlePullBack(1)}
            disabled={lockDefender === 1}
            className={`w-full py-3 rounded-2xl font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer ${
              lockDefender === 1 ? 'bg-zinc-400 text-zinc-700' : 'bg-amber-300 text-zinc-950'
            }`}
          >
            {lockDefender === 1 ? 'FLINCHED!' : 'PULL BACK!'}
          </button>
        )}

        <div className="flex items-center justify-between w-full text-zinc-950 font-display font-bold text-sm">
          <span>BLUE (P1)</span>
          <span className="px-2.5 py-0.5 rounded-full bg-white/40 border border-zinc-950/30">
            {scores.p1} / {WIN_SCORE}
          </span>
        </div>
      </div>
    </div>
  );
};
