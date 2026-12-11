import { create } from 'zustand';
import { DEFAULT_HOBBY } from '../data/hobbies';

export type GroupSize = 'duo' | 'trio' | 'squad' | 'open';

export type ConnectionStatus =
  | 'idle'
  | 'matching'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error';

export interface MatchPreferences {
  age_group: string;
  group_size: GroupSize;
  hobbies: string[];
  mbti: string;
}

export type DeliveryStatus = 'sending' | 'sent' | 'failed';

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  timestamp: number;
  type?: 'chat' | 'system';
  deliveryStatus?: DeliveryStatus;
  failureReason?: string;
}

interface ChatState {
  clientId: string;
  preferences: MatchPreferences;
  channel_id: string | null;
  occupancy: number;
  messages: ChatMessage[];
  mutedPeerIds: string[];
  reportedPeerIds: string[];
  status: ConnectionStatus;
  error: string | null;
  kickedReason: string | null;
  isPrefsModalOpen: boolean;

  setAgeGroup: (age_group: string) => void;
  setGroupSize: (group_size: GroupSize) => void;
  setMbti: (mbti: string) => void;
  setHobbies: (hobbies: string[]) => void;
  toggleHobby: (hobby: string) => void;
  removeHobby: (hobby: string) => void;

  findMatch: () => Promise<void>;
  addMessage: (message: ChatMessage) => void;
  updateMessageDelivery: (
    id: string,
    deliveryStatus: DeliveryStatus,
    failureReason?: string
  ) => void;
  setOccupancy: (occupancy: number) => void;
  toggleMutePeer: (peerId: string) => void;
  markPeerReported: (peerId: string) => void;
  setStatus: (status: ConnectionStatus) => void;
  setError: (error: string | null) => void;
  setKickedReason: (reason: string | null) => void;
  leaveMatch: () => void;
  openPrefsModal: () => void;
  closePrefsModal: () => void;
}

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

const createSessionId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `client-${Math.random().toString(36).slice(2, 11)}`;
};

export const useChatStore = create<ChatState>((set, get) => ({
  clientId: createSessionId(),
  preferences: {
    age_group: '18-24',
    group_size: 'duo',
    hobbies: [DEFAULT_HOBBY],
    mbti: 'Any',
  },
  channel_id: null,
  occupancy: 1,
  messages: [],
  mutedPeerIds: [],
  reportedPeerIds: [],
  status: 'idle',
  error: null,
  kickedReason: null,
  isPrefsModalOpen: false,

  setAgeGroup: (age_group) =>
    set((state) => ({
      preferences: { ...state.preferences, age_group },
    })),

  setGroupSize: (group_size) =>
    set((state) => ({
      preferences: { ...state.preferences, group_size },
    })),

  setMbti: (mbti) =>
    set((state) => ({
      preferences: { ...state.preferences, mbti },
    })),

  setHobbies: (hobbies) =>
    set((state) => ({
      preferences: { ...state.preferences, hobbies },
    })),

  toggleHobby: (hobby) =>
    set((state) => {
      const cleaned = hobby.trim();
      if (!cleaned) return state;
      const exists = state.preferences.hobbies.some(
        (h) => h.toLowerCase() === cleaned.toLowerCase()
      );
      const next = exists
        ? state.preferences.hobbies.filter(
            (h) => h.toLowerCase() !== cleaned.toLowerCase()
          )
        : [...state.preferences.hobbies, cleaned];
      return { preferences: { ...state.preferences, hobbies: next } };
    }),

  removeHobby: (hobby) =>
    set((state) => ({
      preferences: {
        ...state.preferences,
        hobbies: state.preferences.hobbies.filter((h) => h !== hobby),
      },
    })),

  findMatch: async () => {
    const { preferences } = get();
    set({ status: 'matching', error: null });

    try {
      const response = await fetch(`${API_BASE}/api/match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(preferences),
      });

      if (!response.ok) {
        const detailText = await response.text();
        let message = detailText || `Matchmaking failed (${response.status})`;
        try {
          const parsed = JSON.parse(detailText) as { detail?: string };
          if (typeof parsed.detail === 'string') {
            message = parsed.detail;
          }
        } catch {
          // Keep plain text detail
        }
        throw new Error(message);
      }

      const data = (await response.json()) as { channel_id: string };
      set({
        channel_id: data.channel_id,
        occupancy: 1,
        messages: [],
        mutedPeerIds: [],
        reportedPeerIds: [],
        status: 'connecting',
        error: null,
        kickedReason: null,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach matchmaking server';
      set({ status: 'error', error: message });
    }
  },

  addMessage: (message) =>
    set((state) => {
      const idx = state.messages.findIndex((m) => m.id === message.id);
      if (idx !== -1) {
        const updated = [...state.messages];
        updated[idx] = {
          ...updated[idx],
          ...message,
          deliveryStatus: message.deliveryStatus ?? 'sent',
          failureReason: undefined,
        };
        return { messages: updated };
      }
      return { messages: [...state.messages, message] };
    }),

  updateMessageDelivery: (id, deliveryStatus, failureReason) =>
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === id ? { ...m, deliveryStatus, failureReason } : m
      ),
    })),

  setOccupancy: (occupancy) => set({ occupancy }),
  toggleMutePeer: (peerId) =>
    set((state) => {
      const exists = state.mutedPeerIds.includes(peerId);
      return {
        mutedPeerIds: exists
          ? state.mutedPeerIds.filter((id) => id !== peerId)
          : [...state.mutedPeerIds, peerId],
      };
    }),
  markPeerReported: (peerId) =>
    set((state) => ({
      reportedPeerIds: state.reportedPeerIds.includes(peerId)
        ? state.reportedPeerIds
        : [...state.reportedPeerIds, peerId],
      mutedPeerIds: state.mutedPeerIds.includes(peerId)
        ? state.mutedPeerIds
        : [...state.mutedPeerIds, peerId],
    })),
  setStatus: (status) => set({ status }),
  setError: (error) => set({ error }),
  setKickedReason: (kickedReason) => set({ kickedReason }),

  leaveMatch: () =>
    set({
      channel_id: null,
      occupancy: 1,
      messages: [],
      mutedPeerIds: [],
      reportedPeerIds: [],
      status: 'idle',
      error: null,
    }),

  openPrefsModal: () => set({ isPrefsModalOpen: true }),
  closePrefsModal: () => set({ isPrefsModalOpen: false }),
}));
