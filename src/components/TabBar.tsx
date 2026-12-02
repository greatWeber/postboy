import { useTabs } from "../stores/tabs";

export default function TabBar() {
  const tabs = useTabs((s) => s.tabs);
  const activeTabId = useTabs((s) => s.activeTabId);
  const setActiveTab = useTabs((s) => s.setActiveTab);
  const closeTab = useTabs((s) => s.closeTab);
  const createTab = useTabs((s) => s.createTab);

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
            <span className="max-w-[180px] truncate">
              {t.name === "Untitled" && t.url
                ? t.url.replace(/^https?:\/\//, "").split("/")[0]
                : t.name}
            </span>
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
    </div>
  );
}
