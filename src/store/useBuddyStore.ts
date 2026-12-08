import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BuddySpecies } from '@/components/buddy/buddySprites';

/**
 * Local-only buddy preferences. Deliberately NOT routed through useAppStore/Firestore:
 * this is cosmetic device state, so it can never create sync write loops.
 */
interface BuddyState {
  species: BuddySpecies;
  roamEnabled: boolean;
  hasChosen: boolean;
  /** Transient speech bubble text shown by the roaming buddy (not persisted) */
  announcement: { id: number; text: string } | null;
  setSpecies: (species: BuddySpecies) => void;
  setRoamEnabled: (on: boolean) => void;
  markChosen: () => void;
  announce: (text: string) => void;
  clearAnnouncement: () => void;
}

export const useBuddyStore = create<BuddyState>()(
  persist(
    (set) => ({
      species: 'byte',
      roamEnabled: true,
      hasChosen: false,
      announcement: null,
      setSpecies: (species) => set({ species, hasChosen: true }),
      setRoamEnabled: (roamEnabled) => set({ roamEnabled }),
      markChosen: () => set({ hasChosen: true }),
      announce: (text) => set({ announcement: { id: Date.now(), text } }),
      clearAnnouncement: () => set({ announcement: null }),
    }),
    {
      name: 'obsidian_buddy_v1',
      partialize: (s) => ({ species: s.species, roamEnabled: s.roamEnabled, hasChosen: s.hasChosen }),
    }
  )
);
