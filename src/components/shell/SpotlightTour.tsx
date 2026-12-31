import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useLearner } from '../../context/LearnerContext.tsx';
import {
  getRecommendedProjectTarget,
  getTourSteps,
  type TourStep,
} from '../../engine/trailGuide.ts';
import { PipMascot } from '../shared/Primitives.tsx';

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PADDING = 10;
const CARD_WIDTH_DESKTOP = 356;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export const SpotlightTour: React.FC = () => {
  const {
    snapshot,
    activeTourId,
    completeTour,
    dismissTour,
    setRoute,
    requestTourProjectView,
  } = useLearner();

  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const cardRef = useRef<HTMLDivElement | null>(null);

  const recommended = useMemo(() => getRecommendedProjectTarget(snapshot), [snapshot]);

  const steps: TourStep[] = useMemo(() => {
    if (!activeTourId) return [];
    return getTourSteps(activeTourId, {
      recommendedProjectTitle: recommended.project.title,
      recommendedMilestoneLabel: recommended.milestone.label,
    });
  }, [activeTourId, recommended.project.title, recommended.milestone.label]);

  const currentStep = steps[stepIndex] ?? null;

  // Reset to step 0 when opening a new tour
  useEffect(() => {
    if (!activeTourId) return;
    setStepIndex(0);
    if (activeTourId === 'projects') {
      requestTourProjectView('overview');
    }
  }, [activeTourId, requestTourProjectView]);

  // Synchronize Projects view when stepping between overview (Step 1) and detail (Steps 2-5)
  useEffect(() => {
    if (!activeTourId || !currentStep || activeTourId !== 'projects') return;
    if (currentStep.requiresProjectOverview) {
      requestTourProjectView('overview');
    } else if (currentStep.requiresProjectOpen) {
      requestTourProjectView('open', recommended.project.id, recommended.milestone.id);
    }
  }, [
    activeTourId,
    currentStep,
    recommended.project.id,
    recommended.milestone.id,
    requestTourProjectView,
  ]);

  const measureTarget = useCallback(() => {
    if (!currentStep) {
      setTargetRect(null);
      return;
    }
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = document.querySelector(`[data-tour="${currentStep.target}"]`) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setTargetRect(null);
      return;
    }
    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [currentStep]);

  // Scroll target into view and measure accurately (with a short delay for view transitions)
  useLayoutEffect(() => {
    if (!activeTourId || !currentStep) return;

    const behavior: ScrollBehavior = snapshot.preferences.reduceMotion ? 'auto' : 'smooth';
    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const locateAndScroll = () => {
      const el = document.querySelector(`[data-tour="${currentStep.target}"]`) as HTMLElement | null;
      if (el) {
        const r = el.getBoundingClientRect();
        const isMobile = window.innerWidth < 640;
        const safeBottom = isMobile ? window.innerHeight - 280 : window.innerHeight - 40;
        const outOfView = r.top < 24 || r.bottom > safeBottom;
        if (outOfView) {
          el.scrollIntoView({ behavior, block: 'center', inline: 'nearest' });
        }
      }
      measureTarget();
    };

    locateAndScroll();
    scrollTimer = setTimeout(measureTarget, 140);
    retryTimer = setTimeout(locateAndScroll, 320);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      if (retryTimer) clearTimeout(retryTimer);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [activeTourId, currentStep, measureTarget, snapshot.preferences.reduceMotion]);

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  const handleNext = useCallback(() => {
    if (!activeTourId) return;
    if (isLast) {
      completeTour(activeTourId);
      if (activeTourId === 'projects') {
        setRoute({
          view: 'app',
          tab: 'projects',
          selectedProjectId: recommended.project.id,
        });
        requestTourProjectView('open', recommended.project.id, recommended.milestone.id);
      }
      return;
    }
    setStepIndex((i) => Math.min(i + 1, steps.length - 1));
  }, [
    activeTourId,
    isLast,
    completeTour,
    steps.length,
    setRoute,
    recommended.project.id,
    recommended.milestone.id,
    requestTourProjectView,
  ]);

  const handleBack = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleSkip = useCallback(() => {
    if (!activeTourId) return;
    dismissTour(activeTourId);
  }, [activeTourId, dismissTour]);

  // Keyboard navigation
  useEffect(() => {
    if (!activeTourId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSkip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        e.preventDefault();
        handleBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTourId, handleSkip, handleNext, handleBack, isFirst]);

  // Focus card gently when step opens
  useEffect(() => {
    if (activeTourId && cardRef.current) {
      cardRef.current.focus({ preventScroll: true });
    }
  }, [activeTourId, stepIndex]);

  if (!activeTourId || !currentStep) return null;

  const isMobile = viewport.w < 640;
  const spotStyle: React.CSSProperties | null = targetRect
    ? {
        position: 'fixed',
        top: Math.max(6, targetRect.top - PADDING),
        left: Math.max(6, targetRect.left - PADDING),
        width: Math.min(viewport.w - 12, targetRect.width + PADDING * 2),
        height: Math.min(viewport.h - 12, targetRect.height + PADDING * 2),
        borderRadius: 22,
        boxShadow: '0 0 0 9999px rgba(43, 38, 35, 0.44)',
        border: '2.5px solid #9ED0F7',
        pointerEvents: 'none',
        transition: snapshot.preferences.reduceMotion
          ? 'none'
          : 'top 220ms cubic-bezier(0.16, 1, 0.3, 1), left 220ms cubic-bezier(0.16, 1, 0.3, 1), width 220ms cubic-bezier(0.16, 1, 0.3, 1), height 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        zIndex: 60,
      }
    : null;

  // Compute desktop anchor placement safely clamped inside viewport
  let cardStyle: React.CSSProperties = {};
  if (!isMobile) {
    if (!targetRect) {
      cardStyle = {
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: CARD_WIDTH_DESKTOP,
        maxWidth: 'calc(100vw - 32px)',
        zIndex: 70,
      };
    } else {
      const spaceBelow = viewport.h - (targetRect.top + targetRect.height + PADDING);
      const spaceAbove = targetRect.top - PADDING;
      const spaceRight = viewport.w - (targetRect.left + targetRect.width + PADDING);
      const spaceLeft = targetRect.left - PADDING;
      const approxHeight = 250;

      let top = 24;
      let left = 24;

      if (spaceRight >= CARD_WIDTH_DESKTOP + 24) {
        left = targetRect.left + targetRect.width + PADDING + 16;
        top = clamp(targetRect.top, 20, viewport.h - approxHeight - 20);
      } else if (spaceLeft >= CARD_WIDTH_DESKTOP + 24) {
        left = targetRect.left - PADDING - CARD_WIDTH_DESKTOP - 16;
        top = clamp(targetRect.top, 20, viewport.h - approxHeight - 20);
      } else if (spaceBelow >= approxHeight + 20) {
        top = targetRect.top + targetRect.height + PADDING + 14;
        left = clamp(targetRect.left, 16, viewport.w - CARD_WIDTH_DESKTOP - 16);
      } else if (spaceAbove >= approxHeight + 20) {
        top = targetRect.top - PADDING - approxHeight - 14;
        left = clamp(targetRect.left, 16, viewport.w - CARD_WIDTH_DESKTOP - 16);
      } else {
        top = clamp(viewport.h - approxHeight - 24, 20, viewport.h - 180);
        left = clamp((viewport.w - CARD_WIDTH_DESKTOP) / 2, 16, viewport.w - CARD_WIDTH_DESKTOP - 16);
      }

      cardStyle = {
        position: 'fixed',
        top,
        left,
        width: CARD_WIDTH_DESKTOP,
        maxWidth: 'calc(100vw - 32px)',
        zIndex: 70,
        transition: snapshot.preferences.reduceMotion
          ? 'none'
          : 'top 220ms cubic-bezier(0.16, 1, 0.3, 1), left 220ms cubic-bezier(0.16, 1, 0.3, 1)',
      };
    }
  }

  const finalCtaLabel =
    activeTourId === 'projects'
      ? `Go to ${recommended.milestone.label}`
      : 'Got it';

  return (
    <div
      className="fixed inset-0 z-[55]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trail-guide-title"
      aria-describedby="trail-guide-body"
    >
      {/* Dimmed click-catcher when target has no cutout or outside spotlight */}
      <button
        type="button"
        aria-label="Close guided tour"
        onClick={handleSkip}
        className={`fixed inset-0 cursor-default ${targetRect ? 'bg-transparent' : 'bg-[#2B2623]/45'}`}
      />

      {/* Rounded spotlight cutout highlighting the real UI element */}
      {spotStyle && <div style={spotStyle} aria-hidden="true" />}

      {/* Warm Cantoon Coachmark Card (Desktop anchored / Mobile bottom sheet) */}
      <div
        ref={cardRef}
        tabIndex={-1}
        data-tour-card="true"
        style={isMobile ? undefined : cardStyle}
        className={
          isMobile
            ? 'fixed bottom-0 inset-x-0 z-[70] bg-[#FFFDF9] rounded-t-[26px] border-t-[2px] border-x-[1.5px] border-[#9ED0F7] shadow-[0_-12px_32px_rgba(43,38,35,0.16)] p-5 pb-7 space-y-4 animate-cantoon-pop outline-none focus-visible:outline-none'
            : 'bg-[#FFFDF9] rounded-[24px] border-[1.5px] border-b-[4px] border-[#9ED0F7] border-b-[#78BCEF] shadow-[0_18px_42px_rgba(43,38,35,0.18)] p-5 space-y-3.5 animate-cantoon-pop outline-none focus-visible:outline-none'
        }
      >
        {/* Top Row: label, progress & close */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-0.5 rounded-full bg-[#ECF6FF] border border-[#9ED0F7] text-[#165482] text-[11px] font-extrabold whitespace-nowrap">
              {currentStep.label}
            </span>
            <span className="text-[11px] font-bold text-[#766D64] tabular-nums whitespace-nowrap">
              {stepIndex + 1} of {steps.length}
            </span>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            aria-label="Close tour"
            className="p-1.5 rounded-[10px] text-[#766D64] hover:bg-[#F4EDE0] hover:text-[#2B2623] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Pip + Guidance Copy */}
        <div className="flex items-start gap-3">
          <PipMascot mood={currentStep.mood} size={50} ring decorative className="shrink-0" />
          <div className="min-w-0 space-y-1">
            <h2
              id="trail-guide-title"
              className="font-display text-lg font-semibold leading-snug text-[#2B2623]"
            >
              {currentStep.title}
            </h2>
            <p
              id="trail-guide-body"
              className="text-[13px] font-semibold leading-relaxed text-[#5C554E]"
            >
              {currentStep.body}
            </p>
          </div>
        </div>

        {/* Step dots */}
        <div className="flex items-center gap-1.5 pt-0.5" aria-hidden="true">
          {steps.map((s, idx) => (
            <span
              key={s.id}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex
                  ? 'w-5 bg-[#2558E5]'
                  : idx < stepIndex
                    ? 'w-2 bg-[#8CD9B2]'
                    : 'w-2 bg-[#EAE1D3]'
              }`}
            />
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F1E9DC]">
          <button
            type="button"
            onClick={handleSkip}
            className="text-xs font-bold text-[#766D64] hover:text-[#2B2623] px-2 py-2 rounded-[10px] hover:bg-[#F4EDE0] transition-colors min-h-[38px]"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={handleBack}
                className="cantoon-btn-soft inline-flex items-center gap-1 px-3 py-2 text-xs min-h-[38px]"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="cantoon-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs min-h-[38px] whitespace-nowrap"
            >
              <span>{isFirst && steps.length > 1 ? 'Show me' : isLast ? finalCtaLabel : 'Next'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
