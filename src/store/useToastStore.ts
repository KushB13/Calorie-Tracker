import { create } from 'zustand';

interface ToastState {
  toast: { id: number; text: string } | null;
  showToast: (text: string) => void;
  clearToast: () => void;
}

/** One short confirmation at a time, shown above the bottom bar. */
export const useToastStore = create<ToastState>()((set) => ({
  toast: null,
  showToast: (text) => set((s) => ({ toast: { id: (s.toast?.id ?? 0) + 1, text } })),
  clearToast: () => set({ toast: null }),
}));
