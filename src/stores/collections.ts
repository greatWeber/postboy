import { create } from "zustand";
import type { Collection, HttpRequest } from "../types";

interface CollectionsState {
  collections: Collection[];
  createCollection: (name: string) => string;
  /** Save a request into the first collection (creates one on first save). */
  saveRequest: (request: HttpRequest) => void;
  removeRequest: (collectionId: string, requestId: string) => void;
  /** Append an imported collection. */
  addCollection: (collection: Collection) => void;
}

export const useCollections = create<CollectionsState>((set) => ({
  collections: [],
  createCollection: (name) => {
    const id = crypto.randomUUID();
    set((s) => ({
      collections: [...s.collections, { id, name, items: [] }],
    }));
    return id;
  },
  saveRequest: (request) =>
    set((s) => {
      let collections = s.collections;
      if (collections.length === 0) {
        collections = [
          { id: crypto.randomUUID(), name: "My Collection", items: [] },
        ];
      }
      const [first, ...rest] = collections;
      const saved = structuredClone(request);
      const items = first.items.some((i) => !("type" in i) && i.id === request.id)
        ? first.items.map((i) => (!("type" in i) && i.id === request.id ? saved : i))
        : [...first.items, saved];
      return { collections: [{ ...first, items }, ...rest] };
    }),
  removeRequest: (collectionId, requestId) =>
    set((s) => ({
      collections: s.collections.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              items: c.items.filter(
                (i): i is HttpRequest => !("type" in i) || i.id !== requestId,
              ),
            }
          : c,
      ),
    })),
  addCollection: (collection) =>
    set((s) => ({ collections: [...s.collections, collection] })),
}));
