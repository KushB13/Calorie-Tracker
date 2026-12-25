import { create } from 'zustand';

export interface ToastAction {
  label: string;
  run: () => void;
}

interface ToastState {
  toast: { id: number; text: string; action?: ToastAction } | null;
  showToast: (text: string, action?: ToastAction) => void;
  clearToast: () => void;
}

/** One short confirmation at a time, shown above the bottom bar. It can hold one button. */
export const useToastStore = create<ToastState>()((set) => ({
  toast: null,
  showToast: (text, action) => set((s) => ({ toast: { id: (s.toast?.id ?? 0) + 1, text, action } })),
  clearToast: () => set({ toast: null }),
}));
