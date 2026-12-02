import { load } from "@tauri-apps/plugin-store";
import type { Collection, Environment, HistoryEntry } from "../types";
import { useCollections } from "../stores/collections";
import { useHistory } from "../stores/history";
import { useEnv } from "../stores/env";

const STORE_FILE = "postboy.json";

/**
 * Load persisted collections/history/environments into their stores and keep
 * persisting on every change (debounced). Call once on app startup.
 */
export async function initStorage(): Promise<void> {
  try {
    const store = await load(STORE_FILE);
    const collections = await store.get<Collection[]>("collections");
    const history = await store.get<HistoryEntry[]>("history");
    const environments = await store.get<Environment[]>("environments");
    const activeEnvId = await store.get<string | null>("activeEnvId");
    if (collections) useCollections.setState({ collections });
    if (history) useHistory.setState({ entries: history });
    if (environments) useEnv.setState({ environments });
    if (activeEnvId !== undefined && activeEnvId !== null) {
      useEnv.setState({ activeEnvId });
    }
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
        await store.set("environments", useEnv.getState().environments);
        await store.set("activeEnvId", useEnv.getState().activeEnvId);
      } catch (e) {
        console.warn("[postboy] failed to persist state:", e);
      }
    }, 300);
  };

  useCollections.subscribe(persist);
  useHistory.subscribe(persist);
  useEnv.subscribe(persist);
}
