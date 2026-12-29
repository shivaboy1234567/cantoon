import React from 'react';
import { Check, Gamepad2, Play } from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import { CONCEPTS } from '../../data/curriculum.ts';
import { CONCEPT_GAMES, getConceptGamesByUnit, getToneClasses } from '../../data/conceptGames.ts';
import type { NavTab } from '../../types/cantoon.ts';
import { GameIcon } from './ConceptGameArena.tsx';

export const GameCardGrid: React.FC<{
  returnTab: NavTab;
  unitId?: 'py-unit-1' | 'py-unit-2';
  limit?: number;
  compact?: boolean;
}> = ({ returnTab, unitId, limit, compact = false }) => {
  const { snapshot, setRoute } = useLearner();
  const base = unitId ? getConceptGamesByUnit(unitId) : CONCEPT_GAMES;
  const list = typeof limit === 'number' ? base.slice(0, limit) : base;

  return (
    <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'} gap-3.5`}>
      {list.map((game) => {
        const concept = CONCEPTS.find((c) => c.id === game.conceptId);
        const solved = snapshot.xpLedger.some((e) => e.eventId === `game-${game.gameId}`);
        const tone = getToneClasses(game.tone);
        return (
          <button
            key={game.gameId}
            type="button"
            onClick={() =>
              setRoute({
                view: 'concept-game',
                conceptId: game.conceptId,
                returnTab,
              })
            }
            className="cantoon-card p-4 text-left hover:border-[#9ED0F7] transition-colors active:translate-y-[1px] flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-10 h-10 rounded-[13px] border-[1.5px] border-b-[3px] flex items-center justify-center shrink-0 ${tone.surface} ${tone.border} ${tone.lip} ${tone.text}`}
                >
                  <GameIcon iconKey={game.iconKey} className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-base font-semibold text-[#2B2623] truncate leading-tight">
                    {game.title}
                  </div>
                  <div className="text-[11px] font-bold text-[#766D64] truncate">
                    {concept?.shortTitle ?? game.conceptId} · {game.mechanicLabel}
                  </div>
                </div>
              </div>
              {solved ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFE89E] border border-[#EAC760] text-[10px] font-extrabold text-[#5C3D00] shrink-0">
                  <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                  <span>Done</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F4EDE0] border border-[#E2D7C6] text-[10px] font-bold text-[#5C554E] shrink-0">
                  <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                  <span>{game.estimatedMinutes}m</span>
                </span>
              )}
            </div>
            {!compact && (
              <p className="text-xs font-semibold text-[#5C554E] leading-relaxed">{game.tagline}</p>
            )}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F4EDE0] text-[11px] font-bold">
              <span className={`inline-flex items-center gap-1 ${tone.text}`}>
                <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{solved ? 'Replay game' : 'Play game'}</span>
              </span>
              <span className="text-[#766D64] tabular-nums">+{game.xpBase} XP</span>
            </div>
          </button>
        );
      })}
    </div>
  );
};
