import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useChatStore } from '../store/useChatStore';
import { MatchmakingForm } from './MatchmakingForm';

export function MobilePreferencesDialog() {
  const isPrefsModalOpen = useChatStore((state) => state.isPrefsModalOpen);
  const openPrefsModal = useChatStore((state) => state.openPrefsModal);
  const closePrefsModal = useChatStore((state) => state.closePrefsModal);
  const channel_id = useChatStore((state) => state.channel_id);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const hasAutoPromptedRef = useRef(false);

  // Prompt mobile users on initial app open when no room is active
  useEffect(() => {
    if (hasAutoPromptedRef.current) return;
    hasAutoPromptedRef.current = true;

    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(max-width: 767px)').matches &&
      !channel_id
    ) {
      openPrefsModal();
    }
  }, [channel_id, openPrefsModal]);

  // Close automatically if resized to desktop split-screen
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches && isPrefsModalOpen) {
        closePrefsModal();
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [isPrefsModalOpen, closePrefsModal]);

  // Sync store state with native top-layer modal
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isPrefsModalOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isPrefsModalOpen]);

  // Sync native Esc / light-dismiss close back to store + fallback light-dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      closePrefsModal();
    };

    dialog.addEventListener('close', handleClose);

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };

      let pressedOutside = false;
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
      };

      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);

      return () => {
        dialog.removeEventListener('close', handleClose);
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
    };
  }, [closePrefsModal]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="mobile-prefs-title"
      className="prefs-dialog m-auto w-[calc(100vw-2rem)] max-w-md max-h-[88dvh] overflow-hidden rounded-2xl bg-[#111215] p-0 text-zinc-100 shadow-[0_20px_48px_-12px_rgb(0_0_0/0.65)] ring-1 ring-white/[0.1] open:flex open:flex-col md:hidden"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
        <h1
          id="mobile-prefs-title"
          className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-100"
        >
          Match preferences
        </h1>
        <button
          type="button"
          onClick={closePrefsModal}
          aria-label="Close match preferences"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-[#1c1d21] hover:text-zinc-100 active:scale-[0.97]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <MatchmakingForm inModal onMatched={closePrefsModal} />
      </div>
    </dialog>
  );
}
