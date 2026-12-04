import { SlidersHorizontal } from 'lucide-react';
import { useChatStore } from '../store/useChatStore';

interface Star {
  id: number;
  top: string;
  left: string;
  size: number;
  delay: string;
  duration: string;
}

const STARS: Star[] = Array.from({ length: 44 }, (_, i) => ({
  id: i,
  top: `${((i * 37 + 13) % 96) + 2}%`,
  left: `${((i * 53 + 29) % 96) + 2}%`,
  size: i % 6 === 0 ? 2 : 1.25,
  delay: `${(i % 7) * 0.65}s`,
  duration: `${3.6 + (i % 4) * 1.1}s`,
}));

export function StarlitPlaceholder() {
  const openPrefsModal = useChatStore((state) => state.openPrefsModal);
  const kickedReason = useChatStore((state) => state.kickedReason);

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#0b0c0e] p-8">
      {/* Starfield */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {STARS.map((star) => (
          <span
            key={star.id}
            className="absolute rounded-full bg-zinc-300/80 animate-twinkle motion-reduce:animate-none"
            style={{
              top: star.top,
              left: star.left,
              width: `${star.size}px`,
              height: `${star.size}px`,
              animationDelay: star.delay,
              animationDuration: star.duration,
            }}
          />
        ))}
      </div>

      {/* Quiet, outcome-first prompt */}
      <div className="relative z-10 max-w-sm text-center">
        {kickedReason && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-200"
          >
            Disconnected: {kickedReason}
          </div>
        )}
        <h2 className="text-lg font-semibold tracking-[-0.02em] text-zinc-100 text-balance">
          No active room
        </h2>
        <p className="mt-1.5 text-sm leading-[1.45] text-zinc-400 text-pretty">
          <span className="hidden md:inline">
            Set your match preferences on the left and select Find match to start
            an anonymous chat.
          </span>
          <span className="md:hidden">
            Set your match preferences to open a live room.
          </span>
        </p>
        <button
          type="button"
          onClick={openPrefsModal}
          className="frosted-control mt-5 inline-flex h-10 items-center gap-2 rounded-full px-4 text-xs font-medium text-zinc-100 md:hidden"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-300" />
          <span>Match preferences</span>
        </button>
      </div>
    </div>
  );
}
