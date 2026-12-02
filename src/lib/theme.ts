import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";

const LISTENERS = new Set<() => void>();
let current: Theme = "light";

function apply() {
  document.documentElement.classList.toggle("dark", current === "dark");
  document.documentElement.style.colorScheme = current;
}

/** Call once before React mounts. */
export function initTheme(): void {
  try {
    current = localStorage.getItem("postboy-theme") === "dark" ? "dark" : "light";
  } catch {
    current = "light";
  }
  apply();
}

export function toggleTheme(): void {
  current = current === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("postboy-theme", current);
  } catch {
    // ignore
  }
  apply();
  LISTENERS.forEach((l) => l());
}

export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(
    (cb) => {
      LISTENERS.add(cb);
      return () => LISTENERS.delete(cb);
    },
    () => current,
  );
  return [theme, toggleTheme];
}
