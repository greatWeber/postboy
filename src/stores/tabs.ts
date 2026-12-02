import { create } from "zustand";
import type { AppError, HttpRequest, HttpResponse } from "../types";

export type RequestTab = HttpRequest & {
  response: HttpResponse | null;
  error: AppError | null;
  sending: boolean;
};

export function createRequest(name = "Untitled"): HttpRequest {
  return {
    id: crypto.randomUUID(),
    name,
    method: "GET",
    url: "",
    params: [],
    headers: [],
    body: { kind: "none" },
    auth: { kind: "none" },
  };
}

function toTab(request: HttpRequest): RequestTab {
  return { ...request, response: null, error: null, sending: false };
}

interface TabsState {
  tabs: RequestTab[];
  activeTabId: string | null;
  createTab: (request?: HttpRequest) => void;
  closeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  updateTab: (id: string, patch: Partial<RequestTab>) => void;
}

function initialTab(): RequestTab {
  return toTab(createRequest());
}

export const useTabs = create<TabsState>((set) => ({
  tabs: [initialTab()],
  activeTabId: null,
  createTab: (request) => {
    const tab = toTab(request ?? createRequest());
    set((s) => ({ tabs: [...s.tabs, tab], activeTabId: tab.id }));
  },
  closeTab: (id) =>
    set((s) => {
      const idx = s.tabs.findIndex((t) => t.id === id);
      const tabs = s.tabs.filter((t) => t.id !== id);
      if (tabs.length === 0) {
        const fresh = initialTab();
        return { tabs: [fresh], activeTabId: fresh.id };
      }
      return {
        tabs,
        activeTabId:
          s.activeTabId === id
            ? tabs[Math.min(Math.max(idx, 0), tabs.length - 1)].id
            : s.activeTabId,
      };
    }),
  setActiveTab: (id) => set({ activeTabId: id }),
  updateTab: (id, patch) =>
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    })),
}));

// keep the first tab active on startup
{
  const first = useTabs.getState().tabs[0];
  if (first) useTabs.setState({ activeTabId: first.id });
}

/** Open a request in a new tab (deep-cloned with a fresh id). */
export function openRequest(request: HttpRequest) {
  const clone = structuredClone(request);
  clone.id = crypto.randomUUID();
  useTabs.getState().createTab(clone);
}
