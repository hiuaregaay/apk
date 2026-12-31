import React, { useState } from 'react';
import { Bot, Users } from 'lucide-react';
import { BotDifficulty, TwoPlayerCatalogEntry, TwoPlayerOpponentMode } from '../types';
import { TwoPlayerCoverArt } from '../twoPlayer/TwoPlayerCoverArt';

interface TwoPlayerPreGameModalProps {
  game: TwoPlayerCatalogEntry;
  initialDifficulty: BotDifficulty;
  onStart: (opponent: TwoPlayerOpponentMode, difficulty: BotDifficulty) => void;
  onClose: () => void;
}

/** Expressive circular orange bot face reacting to EASY / NORMAL / HARD */
const BotFaceIcon: React.FC<{ difficulty: BotDifficulty }> = ({ difficulty }) => {
  const isEasy = difficulty === 'easy';
  const isHard = difficulty === 'hard';
  const bg = isEasy ? '#58B847' : isHard ? '#F25041' : '#F59E0B';

  return (
    <div key={difficulty} className="animate-bot-face-pop">
      <svg viewBox="0 0 88 88" className="w-20 h-20 drop-shadow-[0_4px_0_rgba(0,0,0,0.35)]">
        <circle cx="44" cy="44" r="38" fill={bg} stroke="#232A32" strokeWidth="5.5" />
        <ellipse cx="32" cy="24" rx="14" ry="7" fill="#FFFFFF" opacity="0.24" transform="rotate(-18 32 24)" />
        {/* Eyes */}
        {isEasy ? (
          <>
            <circle cx="30" cy="40" r="6" fill="#232A32" />
            <circle cx="58" cy="40" r="6" fill="#232A32" />
            <circle cx="28" cy="38" r="2" fill="#FFFFFF" />
            <circle cx="56" cy="38" r="2" fill="#FFFFFF" />
            <path d="M28 56 Q44 69 60 56" fill="none" stroke="#232A32" strokeWidth="5" strokeLinecap="round" />
          </>
        ) : isHard ? (
          <>
            <path d="M19 32 L38 40" stroke="#232A32" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M69 32 L50 40" stroke="#232A32" strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="30" cy="44" r="5" fill="#FFFFFF" stroke="#232A32" strokeWidth="3" />
            <circle cx="58" cy="44" r="5" fill="#FFFFFF" stroke="#232A32" strokeWidth="3" />
            <circle cx="30" cy="44" r="2.2" fill="#232A32" />
            <circle cx="58" cy="44" r="2.2" fill="#232A32" />
            <path d="M28 60 L36 55 L44 60 L52 55 L60 60" fill="none" stroke="#232A32" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : (
          <>
            <ellipse cx="30" cy="40" rx="5.5" ry="6.5" fill="#232A32" />
            <ellipse cx="58" cy="40" rx="5.5" ry="6.5" fill="#232A32" />
            <circle cx="28.5" cy="38" r="1.8" fill="#FFFFFF" />
            <circle cx="56.5" cy="38" r="1.8" fill="#FFFFFF" />
            <path d="M28 57 Q44 59 60 55" fill="none" stroke="#232A32" strokeWidth="5" strokeLinecap="round" />
          </>
        )}
      </svg>
    </div>
  );
};

export const TwoPlayerPreGameModal: React.FC<TwoPlayerPreGameModalProps> = ({
  game,
  initialDifficulty,
  onStart,
  onClose,
}) => {
  const [step, setStep] = useState<'overview' | 'difficulty'>('overview');
  const [difficulty, setDifficulty] = useState<BotDifficulty>(initialDifficulty);

  const diffIndex = difficulty === 'easy' ? 0 : difficulty === 'normal' ? 1 : 2;
  const diffLabel = difficulty === 'easy' ? 'EASY' : difficulty === 'normal' ? 'NORMAL' : 'HARD';
  const diffAccent = difficulty === 'easy' ? '#58B847' : difficulty === 'normal' ? '#F59E0B' : '#F25041';

  if (step === 'difficulty') {
    return (
      <div className="fixed inset-0 z-50 bg-[#1B222A]/65 backdrop-blur-[2px] flex items-center justify-center p-4">
        <div
          className="w-full max-w-sm bg-white rounded-[30px] p-6 sm:p-7 flex flex-col items-center gap-5 text-[#232A32] animate-pop-in transition-colors duration-200"
          style={{
            border: `7px solid ${diffAccent}`,
            boxShadow: `0 0 0 3px #232A32, 0 10px 0 rgba(21,26,32,0.28)`,
          }}
        >
          <div className="text-center">
            <div className="text-xs font-display font-bold uppercase tracking-[0.14em] text-[#7A8C9E]">
              {game.title}
            </div>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold tracking-wide mt-0.5 transition-colors duration-200"
              style={{ color: diffAccent }}
            >
              {diffLabel}
            </h2>
          </div>

          <BotFaceIcon difficulty={difficulty} />

          {/* Difficulty slider */}
          <div className="w-full space-y-2.5">
            <input
              type="range"
              min={0}
              max={2}
              step={1}
              value={diffIndex}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDifficulty(v === 0 ? 'easy' : v === 1 ? 'normal' : 'hard');
              }}
              aria-label="Bot difficulty"
              className="w-full ink-slider"
            />
            <div className="flex justify-between text-xs font-display font-bold px-1">
              <button
                type="button"
                onClick={() => setDifficulty('easy')}
                className={`px-2 py-0.5 rounded-lg cursor-pointer transition-colors ${
                  difficulty === 'easy'
                    ? 'bg-[#58B847] text-white border-2 border-[#232A32]'
                    : 'text-[#7A8C9E] border-2 border-transparent hover:text-[#232A32]'
                }`}
              >
                EASY
              </button>
              <button
                type="button"
                onClick={() => setDifficulty('normal')}
                className={`px-2 py-0.5 rounded-lg cursor-pointer transition-colors ${
                  difficulty === 'normal'
                    ? 'bg-[#F59E0B] text-[#232A32] border-2 border-[#232A32]'
                    : 'text-[#7A8C9E] border-2 border-transparent hover:text-[#232A32]'
                }`}
              >
                NORMAL
              </button>
              <button
                type="button"
                onClick={() => setDifficulty('hard')}
                className={`px-2 py-0.5 rounded-lg cursor-pointer transition-colors ${
                  difficulty === 'hard'
                    ? 'bg-[#F25041] text-white border-2 border-[#232A32]'
                    : 'text-[#7A8C9E] border-2 border-transparent hover:text-[#232A32]'
                }`}
              >
                HARD
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onStart('vs_cpu', difficulty)}
            className="w-full py-3.5 rounded-2xl bg-[#F5B422] hover:brightness-105 text-[#232A32] font-display font-bold text-xl tracking-wide ink-btn cursor-pointer"
          >
            PLAY
          </button>

          <button
            type="button"
            onClick={() => setStep('overview')}
            className="px-8 py-2 rounded-full bg-[#F27154] hover:brightness-105 text-white font-display font-bold text-sm ink-soft-btn cursor-pointer"
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#1B222A]/65 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div
        className="w-full max-w-sm bg-white rounded-[30px] overflow-hidden shadow-[0_12px_0_rgba(21,26,32,0.28)] flex flex-col max-h-[90dvh] animate-pop-in"
        style={{
          border: `7px solid ${game.accentColor}`,
          boxShadow: `0 0 0 3px #232A32, 0 10px 0 rgba(21,26,32,0.28)`,
        }}
      >
        {/* Top Cover Showcase */}
        <div className="p-4 pb-2 flex flex-col items-center gap-3 bg-[#F7FAFD] border-b-2 border-[#E5ECF2]">
          <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-[20px] border-[4px] border-[#2A3139] overflow-hidden relative shadow-[0_4px_0_rgba(0,0,0,0.12)]">
            <TwoPlayerCoverArt game={game} />
          </div>
          <div className="text-center space-y-0.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#232A32] leading-none">
              {game.title}
            </h2>
            <p className="text-xs font-display font-bold text-[#7A8C9E] uppercase tracking-wider">
              {game.winTarget} · {game.controlStyle}
            </p>
          </div>
        </div>

        {/* Concise How To Play */}
        <div className="px-5 py-3.5 space-y-2 text-[13px] text-[#3F4A56] leading-snug overflow-y-auto">
          {game.howToPlay.map((stepText, idx) => (
            <div key={idx} className="flex items-start gap-2.5">
              <span
                className="w-5 h-5 rounded-full text-white font-display font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5 border border-[#232A32]"
                style={{ backgroundColor: game.accentColor }}
              >
                {idx + 1}
              </span>
              <span>{stepText}</span>
            </div>
          ))}
        </div>

        {/* Primary Play Actions */}
        <div className="px-5 pb-5 pt-2 flex flex-col gap-2.5 bg-white">
          <button
            type="button"
            onClick={() => onStart('local_2p', difficulty)}
            className="w-full py-3.5 rounded-2xl bg-[#1DA1E8] hover:brightness-105 text-white font-display font-bold text-lg tracking-wide flex items-center justify-center gap-2.5 ink-btn cursor-pointer"
          >
            <Users className="w-5 h-5" />
            <span>PLAY VS FRIEND</span>
          </button>

          <button
            type="button"
            onClick={() => setStep('difficulty')}
            className="w-full py-3.5 rounded-2xl bg-[#F5A623] hover:brightness-105 text-[#232A32] font-display font-bold text-lg tracking-wide flex items-center justify-center gap-2.5 ink-btn cursor-pointer"
          >
            <Bot className="w-5 h-5" />
            <span>PLAY VS BOT</span>
          </button>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-9 py-2 rounded-full bg-[#F27154] hover:brightness-105 text-white font-display font-bold text-base ink-soft-btn cursor-pointer"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
