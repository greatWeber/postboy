import { useEffect } from "react";
import TabBar from "./components/TabBar";
import Sidebar from "./components/Sidebar";
import RequestPanel from "./components/RequestPanel/RequestPanel";
import ResponsePanel from "./components/ResponsePanel/ResponsePanel";
import { useTabs } from "./stores/tabs";
import { initStorage } from "./lib/storage";

export default function App() {
  const tabs = useTabs((s) => s.tabs);
  const activeTabId = useTabs((s) => s.activeTabId);
  const createTab = useTabs((s) => s.createTab);
  const activeTab = tabs.find((t) => t.id === activeTabId) ?? null;

  useEffect(() => {
    void initStorage();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "t") {
        e.preventDefault();
        createTab();
      }
      if (mod && e.key === "Enter") {
        e.preventDefault();
        window.dispatchEvent(new Event("postboy:send"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [createTab]);

  return (
    <div className="flex h-full flex-col bg-white text-slate-900">
      <TabBar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="flex min-h-0 flex-1 flex-col">
          {activeTab && (
            <>
              <RequestPanel key={activeTab.id} tab={activeTab} />
              <ResponsePanel key={`resp-${activeTab.id}`} tab={activeTab} />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
