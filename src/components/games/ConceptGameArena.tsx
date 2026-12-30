import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  Cable,
  Calculator,
  CheckCircle2,
  Cog,
  GitBranch,
  KeyRound,
  Layers,
  Package,
  Repeat,
  RotateCcw,
  Scale,
  ScanSearch,
  Scissors,
  Star,
  TrainFront,
} from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { getConceptById } from '../../data/curriculum.ts';
import { getConceptGame, getConceptGamesByUnit, getToneClasses, type ConceptGameMeta } from '../../data/conceptGames.ts';
import { playSoftFeedbackSound } from '../../engine/audio.ts';
import type { NavTab } from '../../types/cantoon.ts';
import { PipMascot, PipSpeechBubble } from '../shared/Primitives.tsx';
import { LabelShelfGame } from './LabelShelfGame.tsx';
import { TypeSorterGame } from './TypeSorterGame.tsx';
import { RecipeBuilderGame } from './RecipeBuilderGame.tsx';
import { BridgeConverterGame } from './BridgeConverterGame.tsx';
import { BalanceScaleGame } from './BalanceScaleGame.tsx';
import { PathSwitcherGame } from './PathSwitcherGame.tsx';
import { StepMachineGame } from './StepMachineGame.tsx';
import { MysteryMachineGame } from './MysteryMachineGame.tsx';
import { IndexTrainGame } from './IndexTrainGame.tsx';
import { ConveyorLoopGame } from './ConveyorLoopGame.tsx';
import { KeyLockerGame } from './KeyLockerGame.tsx';
import { JarCounterGame } from './JarCounterGame.tsx';
import { TextTrimmerGame } from './TextTrimmerGame.tsx';
import {
  calculateGameStars,
  clearGameProgress,
  gameCreditMultiplier,
  gameHintTierLabel,
} from './gameEngine.ts';

export const GameIcon: React.FC<{ iconKey: ConceptGameMeta['iconKey']; className?: string }> = ({
  iconKey,
  className = 'w-5 h-5',
}) => {
  switch (iconKey) {
    case 'boxes': return <Boxes className={className} aria-hidden="true" />;
    case 'layers': return <Layers className={className} aria-hidden="true" />;
    case 'calculator': return <Calculator className={className} aria-hidden="true" />;
    case 'cable': return <Cable className={className} aria-hidden="true" />;
    case 'scale': return <Scale className={className} aria-hidden="true" />;
    case 'split': return <GitBranch className={className} aria-hidden="true" />;
    case 'repeat': return <Repeat className={className} aria-hidden="true" />;
    case 'cog': return <Cog className={className} aria-hidden="true" />;
    case 'train': return <TrainFront className={className} aria-hidden="true" />;
    case 'scan': return <ScanSearch className={className} aria-hidden="true" />;
    case 'key': return <KeyRound className={className} aria-hidden="true" />;
    case 'jar': return <Package className={className} aria-hidden="true" />;
    case 'scissors': return <Scissors className={className} aria-hidden="true" />;
  }
};

export const ConceptGameArena: React.FC<{ conceptId: string; returnTab: NavTab }> = ({
  conceptId,
  returnTab,
}) => {
  const { snapshot, setRoute, recordExerciseAttempt } = useLearner();
  const [summary, setSummary] = useState<{
    attempts: number;
    firstTry: boolean;
    mistakes: number;
    stars: 1 | 2 | 3;
    xpEarned: number;
    alreadyEarned: boolean;
  } | null>(null);
  const [playNonce, setPlayNonce] = useState(0);

  const meta = getConceptGame(conceptId);
  const concept = getConceptById(conceptId);

  if (!meta || !concept) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="cantoon-card p-6 text-center space-y-3">
          <PipMascot mood="think" size={76} className="mx-auto" />
          <p className="text-sm font-semibold text-[#5C554E]">Game not found for this concept.</p>
          <button
            type="button"
            onClick={() => setRoute({ view: 'app', tab: returnTab })}
            className="cantoon-btn-primary px-5 py-2.5 text-sm"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  const tone = getToneClasses(meta.tone);
  const unitGames = getConceptGamesByUnit(meta.unitId);
  const gameIdx = unitGames.findIndex((g) => g.conceptId === conceptId);
  const nextGame = unitGames[(gameIdx + 1) % unitGames.length];
  const eventId = `game-${meta.gameId}`;
  const alreadySolvedBefore = snapshot.xpLedger.some((e) => e.eventId === eventId);

  const handleSound = (kind: 'pass' | 'miss') => {
    playSoftFeedbackSound(kind, snapshot.preferences.soundEnabled);
  };

  const handleComplete = (stats: { attempts: number; firstTry: boolean; mistakes: number }) => {
    const multiplier = gameCreditMultiplier(stats.mistakes);
    const stars = calculateGameStars(stats.mistakes);
    const earned = Math.round(meta.xpBase * multiplier);
    clearGameProgress(meta.gameId);
    recordExerciseAttempt({
      conceptId: meta.conceptId,
      mode: meta.exerciseMode,
      passed: true,
      hintTierMax: gameHintTierLabel(stats.mistakes),
      hintMultiplier: multiplier,
      isFirstTry: stats.mistakes === 0,
      timeToFirstActionMs: 1200,
      outcomeKind: 'concept_game_completed',
      xpLabel: `Game: ${meta.title} (${concept.shortTitle})`,
      xpBase: meta.xpBase,
      eventId,
      minutesDelta: meta.estimatedMinutes,
      fromGame: true,
    });
    setSummary({
      ...stats,
      stars,
      xpEarned: alreadySolvedBefore ? 0 : earned,
      alreadyEarned: alreadySolvedBefore,
    });
    playSoftFeedbackSound('pass', snapshot.preferences.soundEnabled);
  };

  const renderGame = () => {
    const props = { onComplete: handleComplete, onSound: handleSound };
    switch (meta.conceptId) {
      case 'names-values': return <LabelShelfGame key={playNonce} {...props} />;
      case 'print-types': return <TypeSorterGame key={playNonce} {...props} />;
      case 'expressions': return <RecipeBuilderGame key={playNonce} {...props} />;
      case 'input-convert': return <BridgeConverterGame key={playNonce} {...props} />;
      case 'comparisons': return <BalanceScaleGame key={playNonce} {...props} />;
      case 'conditions': return <PathSwitcherGame key={playNonce} {...props} />;
      case 'loops': return <StepMachineGame key={playNonce} {...props} />;
      case 'functions': return <MysteryMachineGame key={playNonce} {...props} />;
      case 'lists': return <IndexTrainGame key={playNonce} {...props} />;
      case 'list-loops': return <ConveyorLoopGame key={playNonce} {...props} />;
      case 'dictionaries': return <KeyLockerGame key={playNonce} {...props} />;
      case 'accumulators': return <JarCounterGame key={playNonce} {...props} />;
      case 'string-tools': return <TextTrimmerGame key={playNonce} {...props} />;
      default: return null;
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Focused Game Header */}
      <header className="sticky top-0 z-20 bg-[#FFFDF9]/95 backdrop-blur border-b-[1.5px] border-[#EAE1D3]">
        <div className="max-w-[920px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setRoute({ view: 'app', tab: returnTab })}
            className="cantoon-btn-soft inline-flex items-center gap-1.5 px-3 py-2 text-xs min-h-[38px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Back</span>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-[11px] border flex items-center justify-center shrink-0 ${tone.surface} ${tone.border} ${tone.text}`}
            >
              <GameIcon iconKey={meta.iconKey} className="w-4 h-4" />
            </span>
            <div className="min-w-0 text-left">
              <div className="font-display text-base font-semibold text-[#2B2623] truncate leading-tight">
                {meta.title}
              </div>
              <div className="text-[11px] font-bold text-[#766D64] truncate leading-tight">
                {concept.title} · {meta.mechanicLabel}
              </div>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full bg-[#FFF8DC] border border-[#F2D377] text-[11px] font-extrabold text-[#745000] whitespace-nowrap shrink-0">
            +{meta.xpBase} XP
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-[920px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {summary ? (
          <div className="cantoon-card p-6 sm:p-10 text-center space-y-6 animate-cantoon-pop max-w-[620px] mx-auto">
            <div className="flex flex-col items-center gap-3">
              <PipMascot mood="celebrate" size={104} ring className="animate-cantoon-wiggle" />
              <div className="flex items-center gap-1.5" aria-label={`${summary.stars} out of 3 stars`}>
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`w-7 h-7 transition-transform ${
                      n <= summary.stars
                        ? 'text-[#D5AE3C] fill-[#FFE38A] scale-105'
                        : 'text-[#DDD0BD]'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
              <PipSpeechBubble direction="left" tone="leaf" className="text-center">
                You beat <strong>{meta.title}</strong>!{' '}
                {summary.stars === 3
                  ? 'Zero mistakes — super clean run!'
                  : `${summary.mistakes} mistake${summary.mistakes === 1 ? '' : 's'} — replay to grab all 3 stars.`}
              </PipSpeechBubble>
            </div>

            <div className="grid grid-cols-3 gap-3 max-w-[440px] mx-auto">
              <div className="rounded-[18px] bg-[#ECF6FF] border-[1.5px] border-[#9ED0F7] p-3">
                <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-[#165482]">
                  <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>XP</span>
                </div>
                <div className="font-display text-xl font-semibold text-[#165482] tabular-nums mt-0.5">
                  {summary.alreadyEarned ? 'Saved' : `+${summary.xpEarned}`}
                </div>
              </div>
              <div className="rounded-[18px] bg-[#EAF9F1] border-[1.5px] border-[#8CD9B2] p-3">
                <div className="text-[11px] font-bold text-[#176642]">Mistakes</div>
                <div className="font-display text-xl font-semibold text-[#176642] tabular-nums mt-0.5">
                  {summary.mistakes}
                </div>
              </div>
              <div className="rounded-[18px] bg-[#FFF8DC] border-[1.5px] border-[#F2D377] p-3">
                <div className="text-[11px] font-bold text-[#745000]">Rating</div>
                <div className="font-display text-base font-semibold text-[#745000] mt-1 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>{summary.stars}/3 stars</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSummary(null);
                  setPlayNonce((n) => n + 1);
                }}
                className="cantoon-btn-soft inline-flex items-center justify-center gap-2 px-5 py-3 text-sm min-h-[46px] w-full sm:w-auto"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Play again</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSummary(null);
                  setPlayNonce((n) => n + 1);
                  setRoute({ view: 'concept-game', conceptId: nextGame.conceptId, returnTab });
                }}
                className="cantoon-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 text-sm min-h-[46px] w-full sm:w-auto"
              >
                <span>Next: {nextGame.title}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setRoute({ view: 'app', tab: returnTab })}
              className="text-xs font-bold text-[#766D64] hover:text-[#2B2623] underline underline-offset-2"
            >
              Return to {returnTab.charAt(0).toUpperCase() + returnTab.slice(1)}
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Compact Pip Coach Bar */}
            <div className="flex items-center gap-3.5">
              <PipMascot mood="code" size={56} ring decorative />
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-semibold text-[#2B2623] leading-tight">
                  {meta.title}
                </h1>
                <p className="text-sm font-semibold text-[#5C554E]">{meta.tagline}</p>
              </div>
            </div>

            {/* Game Stage Card */}
            <section className="cantoon-card p-5 sm:p-7">{renderGame()}</section>
          </div>
        )}
      </main>
    </div>
  );
};
