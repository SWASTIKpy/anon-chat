import { KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';

const HOLD_DURATION_MS = 900;
const KEYBOARD_ARM_TIMEOUT_MS = 3000;

interface HoldToLeaveButtonProps {
  onLeave: () => void;
  className?: string;
}

export function HoldToLeaveButton({
  onLeave,
  className = '',
}: HoldToLeaveButtonProps) {
  const [isHolding, setIsHolding] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [isKeyboardArmed, setIsKeyboardArmed] = useState(false);

  const hintId = useId();
  const timerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const armTimerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const clearHoldTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const clearArmTimer = () => {
    if (armTimerRef.current !== null) {
      window.clearTimeout(armTimerRef.current);
      armTimerRef.current = null;
    }
  };

  const triggerEarlyReleaseHint = () => {
    setShowHint(true);
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
    }
    hintTimerRef.current = window.setTimeout(() => {
      setShowHint(false);
      hintTimerRef.current = null;
    }, 1200);
  };

  const cancelHold = () => {
    const wasHolding = timerRef.current !== null;
    clearHoldTimer();
    setIsHolding(false);
    if (wasHolding && !completedRef.current) {
      triggerEarlyReleaseHint();
    }
  };

  const startHold = () => {
    if (timerRef.current !== null) return;
    completedRef.current = false;
    setShowHint(false);
    clearArmTimer();
    setIsKeyboardArmed(false);
    setIsHolding(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      completedRef.current = true;
      setIsHolding(false);
      onLeave();
    }, HOLD_DURATION_MS);
  };

  useEffect(() => {
    return () => {
      clearHoldTimer();
      clearArmTimer();
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, []);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      if (isKeyboardArmed) {
        clearArmTimer();
        setIsKeyboardArmed(false);
        onLeave();
        return;
      }
      setShowHint(false);
      setIsKeyboardArmed(true);
      clearArmTimer();
      armTimerRef.current = window.setTimeout(() => {
        setIsKeyboardArmed(false);
        armTimerRef.current = null;
      }, KEYBOARD_ARM_TIMEOUT_MS);
    }
  };

  const handleBlur = () => {
    cancelHold();
    clearArmTimer();
    setIsKeyboardArmed(false);
  };

  const label = isKeyboardArmed
    ? 'Press again to leave'
    : showHint
    ? 'Keep holding'
    : 'Hold to leave';

  return (
    <>
      <span id={hintId} className="sr-only">
        Hold for 0.9 seconds, or press Enter or Space twice within 3 seconds, to
        leave the room.
      </span>
      <button
        type="button"
        onPointerDown={(e) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          startHold();
        }}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        onContextMenu={(e) => e.preventDefault()}
        aria-label={label}
        aria-describedby={hintId}
        title="Hold to leave room"
        className={`relative inline-flex min-h-[44px] md:min-h-[40px] shrink-0 select-none touch-none items-center overflow-hidden rounded-[9px] px-3 py-1.5 text-xs font-medium shadow-[inset_0_1px_0_rgb(255_255_255/0.75),0_1px_2px_rgb(0_0_0/0.35)] transition-[transform,background-color,color,box-shadow] duration-150 motion-reduce:transition-none ${
          isHolding
            ? 'scale-[0.98] bg-[#e4e4e7] text-[#111113] ring-1 ring-red-500/80'
            : isKeyboardArmed
            ? 'bg-red-600 text-white ring-1 ring-red-400 hover:bg-red-500'
            : showHint
            ? 'bg-red-100 text-red-900 ring-1 ring-red-400/70'
            : 'bg-[#e4e4e7] text-[#111113] ring-1 ring-white/20 hover:bg-[#f4f4f5]'
        } ${className}`}
      >
        <span className="relative z-10 inline-flex items-center gap-1.5">
          <LogOut className="h-3.5 w-3.5" />
          <span>{label}</span>
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 inline-flex items-center justify-center gap-1.5 bg-red-600 px-3 py-1.5 text-white motion-reduce:transition-none"
          style={{
            clipPath: isHolding ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)',
            transitionProperty: 'clip-path',
            transitionDuration: isHolding ? `${HOLD_DURATION_MS}ms` : '180ms',
            transitionTimingFunction: isHolding ? 'linear' : 'ease-out',
          }}
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{label}</span>
        </span>
      </button>
    </>
  );
}
