import { FormEvent, useEffect, useRef, useState } from 'react';
import { Check, Github, Loader2, Search, Star, X } from 'lucide-react';
import { DEFAULT_HOBBY, HOBBY_CATEGORIES } from '../data/hobbies';
import { GroupSize, useChatStore } from '../store/useChatStore';

const AGE_GROUPS = ['18-24', '25-34', '35-44', 'Any'];

const GROUP_SIZES: { value: GroupSize; label: string }[] = [
  { value: 'duo', label: 'Duo (2)' },
  { value: 'trio', label: 'Trio (3)' },
  { value: 'squad', label: 'Squad (4)' },
  { value: 'open', label: 'Open (up to 10)' },
];

const MBTI_TYPES = [
  'Any',
  'INTJ',
  'INTP',
  'ENTJ',
  'ENTP',
  'INFJ',
  'INFP',
  'ENFJ',
  'ENFP',
  'ISTJ',
  'ISFJ',
  'ESTJ',
  'ESFJ',
  'ISTP',
  'ISFP',
  'ESTP',
  'ESFP',
];

interface MatchmakingFormProps {
  inModal?: boolean;
  onMatched?: () => void;
}

export function MatchmakingForm({
  inModal = false,
  onMatched,
}: MatchmakingFormProps = {}) {
  const {
    preferences,
    status,
    error,
    channel_id,
    setAgeGroup,
    setGroupSize,
    setMbti,
    toggleHobby,
    removeHobby,
    findMatch,
  } = useChatStore();

  const [activeCategoryId, setActiveCategoryId] = useState(
    () =>
      HOBBY_CATEGORIES.find((cat) =>
        cat.items.some((item) => item.label === DEFAULT_HOBBY)
      )?.id ?? HOBBY_CATEGORIES[0].id
  );
  const [focusedHobbyLabel, setFocusedHobbyLabel] = useState<string | null>(
    null
  );
  const [confirmRematch, setConfirmRematch] = useState(false);
  const confirmTimerRef = useRef<number | null>(null);
  const isMatching = status === 'matching';

  useEffect(() => {
    setConfirmRematch(false);
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
  }, [channel_id]);

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (channel_id && !confirmRematch) {
      setConfirmRematch(true);
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
      confirmTimerRef.current = window.setTimeout(() => {
        setConfirmRematch(false);
        confirmTimerRef.current = null;
      }, 4000);
      return;
    }
    setConfirmRematch(false);
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
    await findMatch();
    if (useChatStore.getState().channel_id) {
      onMatched?.();
    }
  };

  const activeCategory =
    HOBBY_CATEGORIES.find((cat) => cat.id === activeCategoryId) ??
    HOBBY_CATEGORIES[0];

  const activeHintItem =
    activeCategory.items.find((item) => item.label === focusedHobbyLabel) ??
    activeCategory.items.find((item) =>
      preferences.hobbies.includes(item.label)
    ) ??
    activeCategory.items[0];

  return (
    <form
      onSubmit={handleSubmit}
      className={`flex h-full flex-col justify-between overflow-y-auto ${
        inModal ? 'p-0' : 'p-5'
      }`}
    >
      <div className="space-y-6">
        {!inModal && (
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <h1 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-100">
              anon-texts
            </h1>
            {channel_id && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-400 ring-1 ring-emerald-500/25">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                In room
              </span>
            )}
          </div>
        )}

        {/* Age group */}
        <div className="space-y-1.5">
          <label
            htmlFor="age-group"
            className="block text-[13px] font-medium tracking-[-0.01em] text-zinc-300"
          >
            Age group
          </label>
          <select
            id="age-group"
            name="age_group"
            value={preferences.age_group}
            onChange={(e) => setAgeGroup(e.target.value)}
            className="match-select w-full rounded-[10px] px-3 py-2 text-sm tabular-nums"
          >
            {AGE_GROUPS.map((age) => (
              <option key={age} value={age}>
                {age}
              </option>
            ))}
          </select>
        </div>

        {/* Group size */}
        <div className="space-y-1.5">
          <label
            htmlFor="group-size"
            className="block text-[13px] font-medium tracking-[-0.01em] text-zinc-300"
          >
            Group size
          </label>
          <select
            id="group-size"
            name="group_size"
            value={preferences.group_size}
            onChange={(e) => setGroupSize(e.target.value as GroupSize)}
            className="match-select w-full rounded-[10px] px-3 py-2 text-sm tabular-nums"
          >
            {GROUP_SIZES.map((size) => (
              <option key={size.value} value={size.value}>
                {size.label}
              </option>
            ))}
          </select>
        </div>

        {/* Hobbies */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="block text-[13px] font-medium tracking-[-0.01em] text-zinc-300">
              Hobbies
            </span>
            <span className="text-[11px] tabular-nums text-zinc-400">
              {preferences.hobbies.length} selected
            </span>
          </div>

          {preferences.hobbies.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {preferences.hobbies.map((hobby) => (
                <span
                  key={hobby}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs text-zinc-100 transition-all duration-200 hover:scale-[1.03] motion-reduce:transition-none motion-reduce:hover:scale-100"
                >
                  {hobby}
                  <button
                    type="button"
                    onClick={() => removeHobby(hobby)}
                    aria-label={`Remove ${hobby}`}
                    className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded text-zinc-300 transition hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Category pills (wrap cleanly so no option is clipped) */}
          <div
            role="tablist"
            aria-label="Hobby categories"
            className="flex flex-wrap items-center gap-1.5 pt-0.5"
          >
            {HOBBY_CATEGORIES.map((category) => {
              const isActive = category.id === activeCategory.id;
              const selectedCount = category.items.filter((item) =>
                preferences.hobbies.includes(item.label)
              ).length;

              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  title={category.description}
                  onClick={() => {
                    setActiveCategoryId(category.id);
                    setFocusedHobbyLabel(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-200 motion-reduce:transition-none ${
                    isActive
                      ? 'bg-[#e4e4e7] text-[#111113]'
                      : 'border border-white/10 bg-[#0b0c0e] text-zinc-400 hover:bg-white/10 hover:text-zinc-100'
                  }`}
                >
                  <span>{category.label}</span>
                  {selectedCount > 0 && (
                    <span
                      className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] tabular-nums ${
                        isActive
                          ? 'bg-[#111113]/15 text-[#111113]'
                          : 'bg-white/10 text-zinc-200'
                      }`}
                    >
                      {selectedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active category hobby chips */}
          <div
            role="tabpanel"
            aria-label={activeCategory.label}
            className="space-y-2.5 rounded-xl border border-white/[0.07] bg-[#0b0c0e]/70 p-3"
          >
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-zinc-200">
                {activeCategory.label}
              </p>
              <p className="text-[11px] leading-snug text-zinc-400">
                {activeCategory.description}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {activeCategory.items.map((item) => {
                const isSelected = preferences.hobbies.includes(item.label);
                return (
                  <button
                    key={item.label}
                    type="button"
                    aria-pressed={isSelected}
                    title={item.description}
                    onMouseEnter={() => setFocusedHobbyLabel(item.label)}
                    onFocus={() => setFocusedHobbyLabel(item.label)}
                    onClick={() => {
                      setFocusedHobbyLabel(item.label);
                      toggleHobby(item.label);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-left text-xs transition-all duration-200 hover:scale-[1.02] motion-reduce:transition-none motion-reduce:hover:scale-100 ${
                      isSelected
                        ? 'border-white/25 bg-white/15 font-medium text-zinc-100'
                        : 'border-white/10 bg-[#141519] text-zinc-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {isSelected && (
                      <Check className="h-3 w-3 shrink-0 text-zinc-100" />
                    )}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            {activeHintItem && (
              <p className="min-h-[2rem] border-t border-white/[0.06] pt-2 text-[11px] leading-snug text-zinc-400">
                <span className="font-medium text-zinc-300">
                  {activeHintItem.label}:
                </span>{' '}
                {activeHintItem.description}
              </p>
            )}
          </div>
        </div>

        {/* MBTI */}
        <div className="space-y-1.5">
          <label
            htmlFor="mbti"
            className="block text-[13px] font-medium tracking-[-0.01em] text-zinc-300"
          >
            MBTI
          </label>
          <select
            id="mbti"
            name="mbti"
            value={preferences.mbti}
            onChange={(e) => setMbti(e.target.value)}
            className="match-select w-full rounded-[10px] px-3 py-2 text-sm"
          >
            {MBTI_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[10px] bg-red-500/10 px-3 py-2 text-xs text-red-300 ring-1 ring-red-500/25"
          >
            {error}
          </div>
        )}
      </div>

      <div className="space-y-2.5 pt-6">
        <button
          type="submit"
          disabled={isMatching}
          onBlur={() => setConfirmRematch(false)}
          className={`flex w-full items-center justify-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed ${
            confirmRematch
              ? 'border border-red-400/50 bg-red-900/70 text-red-100 hover:bg-red-900/85 active:translate-y-px'
              : channel_id
              ? 'border border-white/10 bg-[#18191d] text-zinc-300 hover:border-red-500/30 hover:bg-red-900/50 hover:text-red-100 active:translate-y-px'
              : 'tactile-primary'
          }`}
        >
          {isMatching ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
              Finding match
            </>
          ) : (
            <>
              <Search className="h-4 w-4" />
              {confirmRematch
                ? 'Tap again to confirm'
                : channel_id
                ? 'Leave & find new match'
                : 'Find match'}
            </>
          )}
        </button>

        <div className="space-y-2 pt-1">
          <a
            href="https://github.com/SWASTIKpy/anon-chat"
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-[10px] border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-400 transition hover:border-rose-500/60 hover:bg-rose-500/15 hover:text-rose-300 active:translate-y-px"
          >
            <Star className="h-4 w-4 shrink-0" />
            <span>Star the repo</span>
          </a>

          <a
            href="https://github.com/SWASTIKpy/anon-chat/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-[10px] border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:border-white/15 hover:bg-white/[0.08] hover:text-zinc-100 active:translate-y-px"
          >
            <Github className="h-4 w-4 shrink-0 text-zinc-400" />
            <span>Report issues / req features</span>
          </a>
        </div>
      </div>
    </form>
  );
}
