import React, { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, X, Plus } from 'lucide-react';

interface PuzzleToken {
  id: string;
  text: string;
  indent: number;
}

interface CodePuzzleProps {
  tokens: PuzzleToken[];
  placedIds: string[];
  onChangeOrder: (ids: string[]) => void;
  disabled?: boolean;
}

export const CodePuzzle: React.FC<CodePuzzleProps> = ({
  tokens,
  placedIds,
  onChangeOrder,
  disabled = false,
}) => {
  const [dragId, setDragId] = useState<string | null>(null);
  const [grabbedId, setGrabbedId] = useState<string | null>(null);

  const tokenById = new Map(tokens.map((t) => [t.id, t]));
  const available = tokens.filter((t) => !placedIds.includes(t.id));

  const placeToken = (id: string) => {
    if (disabled || placedIds.includes(id)) return;
    onChangeOrder([...placedIds, id]);
  };

  const removeToken = (id: string) => {
    if (disabled) return;
    onChangeOrder(placedIds.filter((item) => item !== id));
    if (grabbedId === id) setGrabbedId(null);
  };

  const moveToken = (index: number, direction: -1 | 1) => {
    if (disabled) return;
    const target = index + direction;
    if (target < 0 || target >= placedIds.length) return;
    const next = [...placedIds];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChangeOrder(next);
  };

  const handleDropOnSlot = (slotIdx: number) => {
    if (!dragId || disabled) return;
    const filtered = placedIds.filter((id) => id !== dragId);
    filtered.splice(slotIdx, 0, dragId);
    onChangeOrder(filtered);
    setDragId(null);
  };

  const handleKeyOnPlaced = (e: React.KeyboardEvent, idx: number, id: string) => {
    if (e.key === ' ') {
      e.preventDefault();
      setGrabbedId((cur) => (cur === id ? null : id));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveToken(idx, -1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveToken(idx, 1);
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      removeToken(id);
    }
  };

  return (
    <div className="space-y-4">
      {/* Answer Slots */}
      <div className="rounded-[22px] border-[1.5px] border-[#EAE1D3] bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-display text-base font-semibold text-[#2B2623]">Your program order</h3>
          <span className="text-xs font-bold text-[#766D64] tabular-nums">
            {placedIds.length} / {tokens.length} lines placed
          </span>
        </div>

        <div
          className="space-y-2.5 min-h-[140px] rounded-[16px] bg-[#FCF7EE] border-[1.5px] border-dashed border-[#DDD0BD] p-3"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleDropOnSlot(placedIds.length);
          }}
        >
          {placedIds.length === 0 && (
            <p className="text-sm font-semibold text-[#766D64] py-8 text-center">
              Tap or drag a code tile below to place it here.
            </p>
          )}
          {placedIds.map((id, idx) => {
            const tok = tokenById.get(id);
            if (!tok) return null;
            const isGrabbed = grabbedId === id;
            return (
              <div
                key={id}
                draggable={!disabled}
                onDragStart={() => setDragId(id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleDropOnSlot(idx);
                }}
                onKeyDown={(e) => handleKeyOnPlaced(e, idx, id)}
                tabIndex={0}
                aria-label={`Line ${idx + 1}: ${tok.text}. Press up or down arrow to reorder, Delete to remove.`}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-[14px] bg-white cantoon-chip-keycap transition-colors ${
                  isGrabbed ? 'border-[#2558E5] bg-[#ECF6FF]' : ''
                }`}
                style={{ marginLeft: `${tok.indent * 20}px` }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <GripVertical className="w-4 h-4 text-[#9A8F82] shrink-0" aria-hidden="true" />
                  <span className="text-xs font-mono text-[#766D64] tabular-nums w-4 shrink-0">
                    {idx + 1}
                  </span>
                  <code className="font-mono text-sm text-[#2B2623] truncate">{tok.text}</code>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveToken(idx, -1)}
                    disabled={disabled || idx === 0}
                    aria-label={`Move ${tok.text} up`}
                    className="p-2 rounded-[10px] text-[#5C554E] hover:bg-[#F4EDE0] disabled:opacity-30 min-w-[36px] min-h-[36px] flex items-center justify-center"
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveToken(idx, 1)}
                    disabled={disabled || idx === placedIds.length - 1}
                    aria-label={`Move ${tok.text} down`}
                    className="p-2 rounded-[10px] text-[#5C554E] hover:bg-[#F4EDE0] disabled:opacity-30 min-w-[36px] min-h-[36px] flex items-center justify-center"
                  >
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeToken(id)}
                    disabled={disabled}
                    aria-label={`Remove ${tok.text}`}
                    className="p-2 rounded-[10px] text-[#5C554E] hover:bg-[#FFF1E8] hover:text-[#9E3F1A] min-w-[36px] min-h-[36px] flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Token Bank */}
      <div className="rounded-[22px] border-[1.5px] border-[#EAE1D3] bg-[#FBF8F3] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-display text-sm font-semibold text-[#5C554E]">Available lines</h3>
          <span className="text-xs font-semibold text-[#766D64]">Tap to add · drag to place</span>
        </div>
        {available.length === 0 ? (
          <p className="text-xs font-bold text-[#766D64]">All lines placed. Check your order above.</p>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            {available.map((tok) => (
              <button
                key={tok.id}
                type="button"
                draggable={!disabled}
                onDragStart={() => setDragId(tok.id)}
                onClick={() => placeToken(tok.id)}
                disabled={disabled}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-[14px] bg-white hover:bg-[#ECF6FF] hover:border-[#9ED0F7] text-[#2B2623] font-mono text-sm cantoon-chip-keycap transition-colors min-h-[44px]"
              >
                <Plus className="w-3.5 h-3.5 text-[#165482] shrink-0" aria-hidden="true" />
                <span>{tok.text}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
