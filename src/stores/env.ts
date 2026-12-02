import { create } from "zustand";
import type { Environment, KeyValue } from "../types";

interface EnvState {
  environments: Environment[];
  activeEnvId: string | null;
  addEnvironment: () => void;
  /** Add an environment imported from Postman. */
  importEnvironment: (name: string, variables: KeyValue[]) => void;
  removeEnvironment: (id: string) => void;
  updateEnvironment: (id: string, patch: Partial<Omit<Environment, "id">>) => void;
  setActiveEnv: (id: string | null) => void;
}

export const useEnv = create<EnvState>((set) => ({
  environments: [],
  activeEnvId: null,
  addEnvironment: () =>
    set((s) => ({
      environments: [
        ...s.environments,
        {
          id: crypto.randomUUID(),
          name: `Environment ${s.environments.length + 1}`,
          variables: [],
        },
      ],
    })),
  importEnvironment: (name, variables) =>
    set((s) => ({
      environments: [
        ...s.environments,
        { id: crypto.randomUUID(), name, variables },
      ],
    })),
  removeEnvironment: (id) =>
    set((s) => ({
      environments: s.environments.filter((e) => e.id !== id),
      activeEnvId: s.activeEnvId === id ? null : s.activeEnvId,
    })),
  updateEnvironment: (id, patch) =>
    set((s) => ({
      environments: s.environments.map((e) =>
        e.id === id ? { ...e, ...patch } : e,
      ),
    })),
  setActiveEnv: (id) => set({ activeEnvId: id }),
}));

/** Variables of the currently active environment (empty if none). */
export function activeVariables(): KeyValue[] {
  const { environments, activeEnvId } = useEnv.getState();
  return environments.find((e) => e.id === activeEnvId)?.variables ?? [];
}
