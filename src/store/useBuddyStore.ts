import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BuddySpecies } from '@/components/buddy/buddySprites';
import type { BuddyDestination, BuddyVisualCardKind } from '@/lib/buddyEngine';
import type { CoachUndoSnapshot } from '@/lib/coachActionExecutor';
import type { OmniChangeDiff } from '@/lib/omniCoachEngine';

export interface BuddyChatMessage {
  id: string;
  role: 'user' | 'buddy';
  text: string;
  destination?: BuddyDestination;
  visualCard?: BuddyVisualCardKind;
  changes?: OmniChangeDiff[];
  undoSnapshot?: CoachUndoSnapshot;
  undone?: boolean;
  apiError?: string;
  retryPrompt?: string;
  timestamp: number;
}

/**
 * Local-only buddy preferences & session chat state. Deliberately NOT routed through
 * useAppStore/Firestore so cosmetic state and chat history can never create sync write loops.
 */
interface BuddyState {
  species: BuddySpecies;
  roamEnabled: boolean;
  hasChosen: boolean;
  /** Transient speech bubble text shown by the roaming buddy (not persisted) */
  announcement: { id: number; text: string } | null;
  /** In-memory chat history & undo stack preserved across tab switches (not persisted to localStorage) */
  messages: BuddyChatMessage[];
  setSpecies: (species: BuddySpecies) => void;
  setRoamEnabled: (on: boolean) => void;
  markChosen: () => void;
  announce: (text: string) => void;
  clearAnnouncement: () => void;
  setMessages: (
    next: BuddyChatMessage[] | ((prev: BuddyChatMessage[]) => BuddyChatMessage[])
  ) => void;
  clearMessages: () => void;
}

export const useBuddyStore = create<BuddyState>()(
  persist(
    (set) => ({
      species: 'byte',
      roamEnabled: true,
      hasChosen: false,
      announcement: null,
      messages: [],
      setSpecies: (species) => set({ species, hasChosen: true }),
      setRoamEnabled: (roamEnabled) => set({ roamEnabled }),
      markChosen: () => set({ hasChosen: true }),
      announce: (text) => set({ announcement: { id: Date.now(), text } }),
      clearAnnouncement: () => set({ announcement: null }),
      setMessages: (next) =>
        set((state) => ({
          messages: typeof next === 'function' ? next(state.messages) : next,
        })),
      clearMessages: () => set({ messages: [] }),
    }),
    {
      name: 'obsidian_buddy_v1',
      partialize: (s) => ({ species: s.species, roamEnabled: s.roamEnabled, hasChosen: s.hasChosen }),
    }
  )
);
