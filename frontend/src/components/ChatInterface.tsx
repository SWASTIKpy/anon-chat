import {
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertCircle,
  ArrowDown,
  Flag,
  RotateCw,
  Send,
  SlidersHorizontal,
  VolumeX,
} from 'lucide-react';
import { ChatMessage, GroupSize, useChatStore } from '../store/useChatStore';
import { HoldToLeaveButton } from './HoldToLeaveButton';
import { StarlitCanvas } from './StarlitCanvas';

const GROUP_SIZE_LABELS: Record<GroupSize, string> = {
  duo: 'Duo',
  trio: 'Trio',
  squad: 'Squad',
  open: 'Open (up to 10)',
};

const PEER_DOT_COLORS = [
  'bg-sky-400',
  'bg-emerald-400',
  'bg-amber-400',
  'bg-violet-400',
  'bg-pink-400',
  'bg-cyan-400',
  'bg-orange-400',
  'bg-lime-400',
  'bg-indigo-400',
  'bg-rose-400',
];

const SOME_LABELS = [
  'someone',
  'sometwo',
  'somethree',
  'somefour',
  'somefive',
  'somesix',
  'someseven',
  'someeight',
  'somenine',
  'someten',
];

const getSomeLabel = (index: number): string =>
  SOME_LABELS[index - 1] ?? `some${index}`;

const GROUP_WINDOW_MS = 2 * 60 * 1000;
const DELIVERY_TIMEOUT_MS = 4000;

interface SystemEventPayload {
  type: 'system';
  event: 'occupancy' | 'peer_joined' | 'peer_left' | 'message_blocked' | 'kicked';
  count?: number;
  messageId?: string;
  reason?: string;
}

const getWebSocketUrl = (channelId: string): string => {
  const configured = import.meta.env.VITE_WS_URL as string | undefined;
  if (configured) {
    return `${configured.replace(/\/$/, '')}/ws/${channelId}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/${channelId}`;
};

export function ChatInterface() {
  const {
    channel_id,
    clientId,
    occupancy,
    messages,
    mutedPeerIds,
    reportedPeerIds,
    status,
    preferences,
    addMessage,
    updateMessageDelivery,
    setOccupancy,
    toggleMutePeer,
    markPeerReported,
    setStatus,
    setKickedReason,
    leaveMatch,
    openPrefsModal,
  } = useChatStore();

  const [draft, setDraft] = useState('');
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [hasUnreadBelow, setHasUnreadBelow] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const deliveryTimersRef = useRef<Map<string, number>>(new Map());
  const isNearBottomRef = useRef(true);
  const hasReceivedOccupancyRef = useRef(false);
  const groupSizeRef = useRef(preferences.group_size);
  groupSizeRef.current = preferences.group_size;

  const peerIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    let nextIndex = 1;
    for (const msg of messages) {
      if (
        msg.type !== 'system' &&
        msg.senderId !== clientId &&
        !map.has(msg.senderId)
      ) {
        map.set(msg.senderId, nextIndex);
        nextIndex += 1;
      }
    }
    return map;
  }, [messages, clientId]);

  const scrollToBottom = useCallback((behavior?: ScrollBehavior) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    feedEndRef.current?.scrollIntoView({
      behavior: prefersReduced ? 'auto' : (behavior ?? 'smooth'),
    });
    setHasUnreadBelow(false);
  }, []);

  const handleFeedScroll = () => {
    const el = feedContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 80;
    isNearBottomRef.current = nearBottom;
    setIsNearBottom(nearBottom);
    if (nearBottom) {
      setHasUnreadBelow(false);
    }
  };

  useEffect(() => {
    const el = feedContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (isNearBottomRef.current) {
        el.scrollTop = el.scrollHeight;
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (messages.length === 0) return;
    const latest = messages[messages.length - 1];
    const isOwnLatest = latest.senderId === clientId;

    if (isNearBottomRef.current || isOwnLatest) {
      scrollToBottom('smooth');
    } else {
      setHasUnreadBelow(true);
    }
  }, [messages, clientId, scrollToBottom]);

  useEffect(() => {
    if (
      status === 'connected' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: fine)').matches
    ) {
      composerRef.current?.focus();
    }
  }, [status]);

  useEffect(() => {
    if (!channel_id) return;

    let cancelled = false;
    let attempt = 0;
    hasReceivedOccupancyRef.current = false;

    const clearDeliveryTimers = () => {
      for (const timer of deliveryTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      deliveryTimersRef.current.clear();
    };

    const connect = () => {
      if (cancelled) return;
      setStatus(attempt === 0 ? 'connecting' : 'disconnected');

      const ws = new WebSocket(getWebSocketUrl(channel_id));
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        attempt = 0;
        setStatus('connected');
      };

      ws.onmessage = (event) => {
        const raw = typeof event.data === 'string' ? event.data : '';
        if (!raw) return;

        try {
          const parsed = JSON.parse(raw) as Partial<ChatMessage> &
            Partial<SystemEventPayload>;

          if (parsed.type === 'system' && parsed.event) {
            if (parsed.event === 'occupancy' && typeof parsed.count === 'number') {
              hasReceivedOccupancyRef.current = true;
              setOccupancy(parsed.count);
              return;
            }

            if (
              parsed.event === 'peer_joined' &&
              typeof parsed.count === 'number'
            ) {
              setOccupancy(parsed.count);
              if (hasReceivedOccupancyRef.current && parsed.count > 1) {
                addMessage({
                  id: `sys-join-${Date.now()}-${Math.random()}`,
                  senderId: 'system',
                  type: 'system',
                  text:
                    groupSizeRef.current === 'duo'
                      ? 'someone joined'
                      : `${getSomeLabel(parsed.count - 1)} joined (${parsed.count} in room)`,
                  timestamp: Date.now(),
                });
              }
              return;
            }

            if (
              parsed.event === 'peer_left' &&
              typeof parsed.count === 'number'
            ) {
              setOccupancy(parsed.count);
              addMessage({
                id: `sys-leave-${Date.now()}-${Math.random()}`,
                senderId: 'system',
                type: 'system',
                text:
                  groupSizeRef.current === 'duo'
                    ? 'someone left the room'
                    : `someone left (${parsed.count} in room)`,
                timestamp: Date.now(),
              });
              return;
            }

            if (parsed.event === 'message_blocked' && parsed.messageId) {
              const timer = deliveryTimersRef.current.get(parsed.messageId);
              if (timer !== undefined) {
                window.clearTimeout(timer);
                deliveryTimersRef.current.delete(parsed.messageId);
              }
              updateMessageDelivery(
                parsed.messageId,
                'failed',
                parsed.reason ?? 'Blocked by moderation filter'
              );
              return;
            }

            if (parsed.event === 'kicked') {
              cancelled = true;
              clearDeliveryTimers();
              setKickedReason(
                parsed.reason ?? 'Talk respectfully or go touch grass.'
              );
              leaveMatch();
              ws.close();
              return;
            }
          }

          if (
            typeof parsed.text === 'string' &&
            typeof parsed.senderId === 'string'
          ) {
            if (parsed.id) {
              const timer = deliveryTimersRef.current.get(parsed.id);
              if (timer !== undefined) {
                window.clearTimeout(timer);
                deliveryTimersRef.current.delete(parsed.id);
              }
            }
            addMessage({
              id: parsed.id ?? `${Date.now()}-${Math.random()}`,
              senderId: parsed.senderId,
              text: parsed.text,
              timestamp: parsed.timestamp ?? Date.now(),
              deliveryStatus: 'sent',
            });
            return;
          }
        } catch {
          // Fallback for plain-text clients
        }

        addMessage({
          id: `${Date.now()}-${Math.random()}`,
          senderId: 'external',
          text: raw,
          timestamp: Date.now(),
          deliveryStatus: 'sent',
        });
      };

      ws.onclose = () => {
        if (cancelled) return;
        if (attempt >= 4) {
          setStatus('error');
          return;
        }
        setStatus('disconnected');
        const delay = Math.min(1000 * 2 ** attempt, 8000);
        attempt += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      cancelled = true;
      clearDeliveryTimers();
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [
    channel_id,
    addMessage,
    updateMessageDelivery,
    setOccupancy,
    setStatus,
    setKickedReason,
    leaveMatch,
  ]);

  const dispatchMessage = (payload: ChatMessage) => {
    const existingTimer = deliveryTimersRef.current.get(payload.id);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }

    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      addMessage({
        ...payload,
        deliveryStatus: 'failed',
        failureReason: 'Failed to send - Tap to retry',
      });
      return;
    }

    addMessage({
      ...payload,
      deliveryStatus: 'sending',
    });

    try {
      wsRef.current.send(
        JSON.stringify({
          id: payload.id,
          senderId: payload.senderId,
          text: payload.text,
          timestamp: payload.timestamp,
        })
      );

      const timer = window.setTimeout(() => {
        deliveryTimersRef.current.delete(payload.id);
        updateMessageDelivery(
          payload.id,
          'failed',
          'Failed to send - Tap to retry'
        );
      }, DELIVERY_TIMEOUT_MS);
      deliveryTimersRef.current.set(payload.id, timer);
    } catch {
      updateMessageDelivery(
        payload.id,
        'failed',
        'Failed to send - Tap to retry'
      );
    }
  };

  const submitMessage = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;

    const payload: ChatMessage = {
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,
      senderId: clientId,
      text: trimmed,
      timestamp: Date.now(),
    };

    setDraft('');
    dispatchMessage(payload);
  };

  const handleRetryMessage = (msg: ChatMessage) => {
    dispatchMessage({
      id: msg.id,
      senderId: msg.senderId,
      text: msg.text,
      timestamp: Date.now(),
    });
  };

  const handleMutePeer = (peerId: string, peerLabel: string) => {
    toggleMutePeer(peerId);
    addMessage({
      id: `sys-mute-${Date.now()}-${Math.random()}`,
      senderId: 'system',
      type: 'system',
      text: `Muted ${peerLabel} for this session`,
      timestamp: Date.now(),
    });
  };

  const handleReportPeer = (peerId: string, peerLabel: string) => {
    if (reportedPeerIds.includes(peerId)) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'report',
          targetId: peerId,
        })
      );
    }
    markPeerReported(peerId);
    addMessage({
      id: `sys-report-${Date.now()}-${Math.random()}`,
      senderId: 'system',
      type: 'system',
      text: `Reported and muted ${peerLabel}`,
      timestamp: Date.now(),
    });
  };

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    submitMessage();
  };

  const handleComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      submitMessage();
    }
  };

  const isConnected = status === 'connected';
  const groupLabel =
    GROUP_SIZE_LABELS[preferences.group_size] ?? preferences.group_size;
  const hobbySummary =
    preferences.hobbies.length > 0
      ? preferences.hobbies.slice(0, 2).join(', ')
      : null;
  const roomSummary = [
    groupLabel,
    preferences.age_group,
    hobbySummary,
    preferences.mbti !== 'Any' ? preferences.mbti : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const statusLabel = (() => {
    if (status === 'error') return 'Connection Lost';
    if (status === 'connecting') return 'Connecting…';
    if (status === 'disconnected') return 'Reconnecting';
    if (occupancy <= 1) return 'Waiting for match…';
    if (preferences.group_size === 'duo' && occupancy === 2) {
      return 'someone joined';
    }
    return `${occupancy} in room`;
  })();

  const statusDotClass = (() => {
    if (status === 'error') return 'bg-red-400';
    if (status === 'connecting' || status === 'disconnected') {
      return 'bg-amber-400 animate-pulse motion-reduce:animate-none';
    }
    if (occupancy <= 1) return 'bg-amber-400';
    return 'bg-emerald-400';
  })();

  const statusBadgeClass = (() => {
    if (status === 'error') {
      return 'bg-red-500/15 text-red-200 ring-1 ring-red-500/30';
    }
    if (status === 'connecting' || status === 'disconnected' || occupancy <= 1) {
      return 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/30';
    }
    return 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-500/30';
  })();

  const composerPlaceholder = (() => {
    if (status === 'connecting') return 'Connecting to room…';
    if (status === 'error') return 'Connection lost — you can still type…';
    if (status === 'disconnected') return 'Reconnecting — you can still type…';
    return 'Write a message…';
  })();

  return (
    <div className="relative flex h-full w-full flex-col bg-[#0b0c0e]">
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#111215] px-4 py-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1 text-[13px] font-semibold tabular-nums ${statusBadgeClass}`}
          >
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${statusDotClass}`} />
            <span>{statusLabel}</span>
          </div>

          <span className="hidden truncate text-xs text-zinc-400 sm:inline">
            {roomSummary}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={openPrefsModal}
            aria-label="Edit match preferences"
            title="Match preferences"
            className="frosted-control inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] px-2.5 text-xs font-medium text-zinc-100 md:hidden"
          >
            <SlidersHorizontal className="h-4 w-4 text-zinc-200" />
          </button>
          <HoldToLeaveButton onLeave={leaveMatch} />
        </div>
      </header>

      {/* Connection status notices */}
      {status === 'disconnected' && (
        <div
          role="status"
          aria-live="polite"
          className="shrink-0 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-200"
        >
          Connection interrupted — reconnecting automatically…
        </div>
      )}

      {status === 'error' && (
        <div
          role="alert"
          className="shrink-0 border-b border-red-500/25 bg-red-500/10 px-4 py-2 text-center text-xs text-red-200"
        >
          Connection lost — check your network or leave the room.
        </div>
      )}

      {/* Message feed */}
      <div className="relative flex flex-1 flex-col overflow-hidden">
        <div
          ref={feedContainerRef}
          onScroll={handleFeedScroll}
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label="Chat messages"
          className="relative flex-1 overflow-y-auto px-4 py-5 sm:px-6"
        >
          {messages.length === 0 ? (
            <div className="relative flex h-full items-center justify-center text-center">
              <StarlitCanvas />
              <div className="relative z-10 max-w-sm space-y-2.5 px-2">
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-zinc-200">
                    {status === 'connecting'
                      ? 'Connecting to room…'
                      : occupancy <= 1
                      ? 'Waiting for a match…'
                      : 'Room ready'}
                  </p>
                  <p className="text-xs leading-relaxed text-zinc-400 text-pretty">
                    {status === 'connecting'
                      ? 'Opening your anonymous room.'
                      : preferences.hobbies.length > 0
                      ? `Break the ice — talk about ${preferences.hobbies[0]}.`
                      : "Break the ice — ask what they've been into lately."}
                  </p>
                  <p className="pt-0.5 text-[11px] text-zinc-400">{roomSummary}</p>
                </div>

                <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-400 text-pretty">
                  Everyone here is a stranger. Don&apos;t share your card details,
                  phone number, or Insta. Nothing here is moderated by a human,
                  so you&apos;re accountable for your actions.
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col">
              <div className="mb-4 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2.5 text-center text-[11px] leading-relaxed text-zinc-400 text-pretty">
                Everyone here is a stranger. Don&apos;t share your card details,
                phone number, or Insta. Nothing here is moderated by a human,
                so you&apos;re accountable for your actions.
              </div>
              {messages.map((msg, index) => {
                if (msg.type === 'system' || msg.senderId === 'system') {
                  return (
                    <div
                      key={msg.id}
                      className="my-2 text-center text-[11px] text-zinc-400"
                    >
                      {msg.text}
                    </div>
                  );
                }

                const prev = index > 0 ? messages[index - 1] : null;
                const isGroupedWithPrev =
                  prev !== null &&
                  prev.type !== 'system' &&
                  prev.senderId === msg.senderId &&
                  msg.timestamp - prev.timestamp < GROUP_WINDOW_MS;

                const isOwn = msg.senderId === clientId;
                if (!isOwn && mutedPeerIds.includes(msg.senderId)) {
                  return null;
                }

                const peerNumber = peerIndexMap.get(msg.senderId) ?? 1;
                const peerLabel = getSomeLabel(peerNumber);
                const peerDotClass =
                  PEER_DOT_COLORS[(peerNumber - 1) % PEER_DOT_COLORS.length];

                const time = new Date(msg.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const isFailed = isOwn && msg.deliveryStatus === 'failed';
                const isSending = isOwn && msg.deliveryStatus === 'sending';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isOwn ? 'items-end' : 'items-start'
                    } ${
                      index === 0
                        ? 'mt-0'
                        : isGroupedWithPrev
                        ? 'mt-1.5'
                        : 'mt-4'
                    }`}
                  >
                    {!isGroupedWithPrev && (
                      <div className="mb-1 flex items-center gap-2 px-0.5 text-[11px] tabular-nums text-zinc-400">
                        <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
                          {!isOwn && preferences.group_size !== 'duo' && (
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${peerDotClass}`}
                            />
                          )}
                          {isOwn ? 'You' : peerLabel}
                        </span>
                        <span>{time}</span>
                        {!isOwn && (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                handleMutePeer(msg.senderId, peerLabel)
                              }
                              aria-label={`Mute ${peerLabel}`}
                              title={`Mute ${peerLabel}`}
                              className="inline-flex h-5 items-center gap-1 rounded px-1.5 text-[10px] text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
                            >
                              <VolumeX className="h-3 w-3" />
                              <span>Mute</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleReportPeer(msg.senderId, peerLabel)
                              }
                              aria-label={`Report ${peerLabel}`}
                              title={`Report ${peerLabel}`}
                              className="inline-flex h-5 items-center gap-1 rounded px-1.5 text-[10px] text-zinc-400 transition hover:bg-red-500/15 hover:text-red-300"
                            >
                              <Flag className="h-3 w-3" />
                              <span>Report</span>
                            </button>
                          </span>
                        )}
                      </div>
                    )}
                    <div
                      className={`max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-[1.45] ${
                        isOwn
                          ? `${
                              isFailed
                                ? 'bg-red-500/20 text-red-100 ring-1 ring-red-400/50'
                                : isSending
                                ? 'bg-[#ececee]/75 text-[#111113]'
                                : 'bg-[#ececee] text-[#111113]'
                            } ${isGroupedWithPrev ? 'rounded-tr-md' : ''}`
                          : `bg-[#18191d] text-zinc-100 ring-1 ring-white/[0.08] ${
                              isGroupedWithPrev ? 'rounded-tl-md' : ''
                            }`
                      }`}
                    >
                      {msg.text}
                    </div>
                    {isFailed && (
                      <button
                        type="button"
                        onClick={() => handleRetryMessage(msg)}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-red-300 transition hover:text-red-200"
                      >
                        <AlertCircle className="h-3 w-3 shrink-0" />
                        <span>
                          {msg.failureReason ?? 'Failed to send - Tap to retry'}
                        </span>
                        <RotateCw className="h-3 w-3 shrink-0" />
                      </button>
                    )}
                  </div>
                );
              })}
              <div ref={feedEndRef} />
            </div>
          )}
        </div>

        {/* Scroll-to-latest pill anchored inside feed container above <form> */}
        {!isNearBottom && messages.length > 0 && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2">
            <button
              type="button"
              onClick={() => scrollToBottom('smooth')}
              className="pointer-events-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#1c1d21] px-4 py-2 text-xs font-medium text-zinc-100 shadow-lg shadow-black/40 ring-1 ring-white/[0.14] transition hover:bg-[#24252b] active:scale-[0.97]"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              <span>{hasUnreadBelow ? 'New messages' : 'Jump to latest'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom input bar */}
      <form
        onSubmit={handleSend}
        className="shrink-0 border-t border-white/5 bg-zinc-900/50 p-3 sm:px-6 sm:py-3.5"
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2.5">
          <label htmlFor="chat-input" className="sr-only">
            Message
          </label>
          <div
            className="chat-composer-grow min-w-0 flex-1"
            data-replicated-value={draft}
          >
            <textarea
              ref={composerRef}
              id="chat-input"
              rows={1}
              value={draft}
              onChange={(e) => {
                const next = e.target.value;
                if (draft === '' && next === '\n') return;
                setDraft(next);
              }}
              onKeyDown={handleComposerKeyDown}
              placeholder={composerPlaceholder}
              className="chat-composer-input block min-h-[44px] rounded-[20px] bg-[#0b0c0e] px-4 py-2.5 text-sm leading-[1.4] text-zinc-100 placeholder:text-zinc-400 ring-1 ring-white/[0.08] outline-none transition focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!isConnected || !draft.trim()}
            aria-label="Send message"
            title="Send message (Enter)"
            className="inline-flex h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[20px] bg-[#e4e4e7] px-4 text-sm font-medium text-[#111113] shadow-[inset_0_1px_0_rgb(255_255_255/0.75),0_1px_2px_rgb(0_0_0/0.35)] ring-1 ring-white/20 transition hover:bg-[#f4f4f5] active:translate-y-px disabled:cursor-not-allowed disabled:bg-[#d4d4d8]/25 disabled:text-zinc-300 disabled:shadow-none disabled:ring-white/10"
          >
            <Send className="h-4 w-4 shrink-0" />
            <span>Send</span>
          </button>
        </div>
      </form>
    </div>
  );
}
