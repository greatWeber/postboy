import { useState } from "react";
import { useTabs } from "../stores/tabs";
import { useTheme } from "../lib/theme";

export default function TabBar() {
  const tabs = useTabs((s) => s.tabs);
  const activeTabId = useTabs((s) => s.activeTabId);
  const setActiveTab = useTabs((s) => s.setActiveTab);
  const closeTab = useTabs((s) => s.closeTab);
  const createTab = useTabs((s) => s.createTab);
  const updateTab = useTabs((s) => s.updateTab);
  const [theme, toggleTheme] = useTheme();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const commitRename = (id: string, fallback: string) => {
    updateTab(id, { name: draft.trim() || fallback });
    setEditingId(null);
  };

  return (
    <div className="flex flex-none items-center border-b border-slate-200 bg-slate-50">
      <div className="flex overflow-x-auto">
        {tabs.map((t) => (
          <div
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`group flex cursor-pointer items-center gap-2 border-r border-slate-200 px-4 py-2 text-sm select-none ${
              t.id === activeTabId
                ? "bg-white font-medium text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.sending && (
              <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-500" />
            )}
            {editingId === t.id ? (
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onBlur={() => commitRename(t.id, t.name)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitRename(t.id, t.name);
                  if (e.key === "Escape") setEditingId(null);
                }}
                className="w-36 rounded border border-indigo-400 px-1 py-0.5 text-sm focus:outline-none"
              />
            ) : (
              <span
                onDoubleClick={() => {
                  setEditingId(t.id);
                  setDraft(t.name);
                }}
                title="双击重命名"
                className="max-w-[180px] truncate"
              >
                {t.name === "Untitled" && t.url
                  ? t.url.replace(/^https?:\/\//, "").split("/")[0]
                  : t.name}
              </span>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                closeTab(t.id);
              }}
              className="rounded px-1 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-slate-200 hover:text-slate-700"
              aria-label="Close tab"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <button
        onClick={() => createTab()}
        className="px-3 py-2 text-lg leading-none text-slate-400 hover:text-indigo-600"
        title="New tab (⌘T)"
      >
        +
      </button>
      <button
        onClick={toggleTheme}
        className="ml-auto px-3 py-2 text-sm text-slate-400 hover:text-indigo-600"
        title="切换亮/暗主题"
      >
        {theme === "dark" ? "☀️" : "🌙"}
      </button>
    </div>
  );
}
