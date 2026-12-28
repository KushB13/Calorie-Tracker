import { create } from 'zustand';
import type { BuddyDestination, BuddyVisualCardKind } from '@/lib/buddyEngine';
import type { HabitIdea } from '@/components/habits/habitLook';
import type { HabitChoice, HabitUndo } from '@/lib/coachHabits';
import type { CoachUndoSnapshot } from '@/lib/coachActionExecutor';
import type { OmniChangeDiff } from '@/lib/omniCoachEngine';
import { useAppStore } from '@/store/useAppStore';

export interface CoachMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  destination?: BuddyDestination;
  visualCard?: BuddyVisualCardKind;
  changes?: OmniChangeDiff[];
  undoSnapshot?: CoachUndoSnapshot;
  undone?: boolean;
  habitUndo?: HabitUndo[];
  /** Answers to a question about a habit */
  choices?: HabitChoice[];
  /** Suggested habits, with the way back once one is added */
  ideas?: { idea: HabitIdea; undo?: HabitUndo[] }[];
  /** Set when the AI didn't answer and the built-in coach did. Never shown to the user. */
  apiError?: string;
  retryPrompt?: string;
  timestamp: number;
}

/**
 * Whether Coach is open, and this session's chat. In memory only: undo snapshots go stale, and
 * keeping it out of useAppStore means chat can never cause Firestore sync writes.
 */
interface CoachState {
  open: boolean;
  messages: CoachMessage[];
  openCoach: () => void;
  closeCoach: () => void;
  setMessages: (next: CoachMessage[] | ((prev: CoachMessage[]) => CoachMessage[])) => void;
  clearMessages: () => void;
}

export const useCoachStore = create<CoachState>()((set) => ({
  open: false,
  messages: [],
  openCoach: () => set({ open: true }),
  closeCoach: () => set({ open: false }),
  setMessages: (next) =>
    set((state) => ({ messages: typeof next === 'function' ? next(state.messages) : next })),
  clearMessages: () => set({ messages: [] }),
}));

// The chat and its undo snapshots belong to one account, so they never outlive it (LL-030).
useAppStore.subscribe((state, prev) => {
  if (state.userDoc?.uid !== prev.userDoc?.uid) useCoachStore.setState({ open: false, messages: [] });
});

// The removed Pixel Buddy and demo kept their data here.
try {
  globalThis.localStorage?.removeItem('obsidian_buddy_v1');
  globalThis.localStorage?.removeItem('obsidian_demo_v1');
} catch {
  // Storage can be blocked in private browsing; there is nothing to clean up then.
}
