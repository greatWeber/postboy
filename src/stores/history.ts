import { create } from "zustand";
import type { HistoryEntry, HttpRequest } from "../types";

const MAX_HISTORY = 100;

interface HistoryState {
  entries: HistoryEntry[];
  add: (request: HttpRequest, status: number | null, timeMs: number) => void;
  clear: () => void;
}

export const useHistory = create<HistoryState>((set) => ({
  entries: [],
  add: (request, status, timeMs) =>
    set((s) => ({
      entries: [
        {
          id: crypto.randomUUID(),
          request,
          status,
          timeMs,
          createdAt: Date.now(),
        },
        ...s.entries,
      ].slice(0, MAX_HISTORY),
    })),
  clear: () => set({ entries: [] }),
}));
