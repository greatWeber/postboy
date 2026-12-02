import { load } from "@tauri-apps/plugin-store";
import type { Collection, HistoryEntry } from "../types";
import { useCollections } from "../stores/collections";
import { useHistory } from "../stores/history";

const STORE_FILE = "postboy.json";

/**
 * Load persisted collections/history into their stores and keep persisting
 * on every change (debounced). Call once on app startup.
 */
export async function initStorage(): Promise<void> {
  try {
    const store = await load(STORE_FILE);
    const collections = await store.get<Collection[]>("collections");
    const history = await store.get<HistoryEntry[]>("history");
    if (collections) useCollections.setState({ collections });
    if (history) useHistory.setState({ entries: history });
  } catch (e) {
    console.warn("[postboy] failed to load persisted state:", e);
  }

  let timer: number | undefined;
  const persist = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(async () => {
      try {
        const store = await load(STORE_FILE);
        await store.set("collections", useCollections.getState().collections);
        await store.set("history", useHistory.getState().entries);
      } catch (e) {
        console.warn("[postboy] failed to persist state:", e);
      }
    }, 300);
  };

  useCollections.subscribe(persist);
  useHistory.subscribe(persist);
}
