import { useState } from "react";
import type { HttpRequest } from "../types";
import { useCollections } from "../stores/collections";
import { useHistory } from "../stores/history";
import { openRequest } from "../stores/tabs";

type Section = "collections" | "history";

export default function Sidebar() {
  const collections = useCollections((s) => s.collections);
  const history = useHistory((s) => s.entries);
  const clearHistory = useHistory((s) => s.clear);
  const [section, setSection] = useState<Section>("collections");

  const tabCls = (active: boolean) =>
    `flex-1 px-3 py-2 text-sm ${
      active
        ? "border-b-2 border-indigo-600 font-medium text-indigo-600"
        : "text-slate-500 hover:text-slate-800"
    }`;

  return (
    <aside className="flex w-64 flex-none flex-col border-r border-slate-200 bg-slate-50">
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setSection("collections")}
          className={tabCls(section === "collections")}
        >
          Collections
        </button>
        <button
          onClick={() => setSection("history")}
          className={tabCls(section === "history")}
        >
          History
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-2">
        {section === "collections" ? (
          collections.length === 0 ? (
            <p className="p-2 text-xs leading-5 text-slate-400">
              还没有集合。发送请求后点击 Save 即可保存到这里。
            </p>
          ) : (
            collections.map((c) => (
              <div key={c.id} className="mb-3">
                <p className="px-2 py-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                  {c.name}
                </p>
                {c.items
                  .filter((i): i is HttpRequest => !("type" in i))
                  .map((r) => (
                    <button
                      key={r.id}
                      onClick={() => openRequest(r)}
                      className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-slate-200"
                    >
                      <span className="w-14 shrink-0 font-mono text-[10px] font-semibold text-indigo-600">
                        {r.method}
                      </span>
                      <span className="truncate text-sm text-slate-700">
                        {r.name === "Untitled" ? r.url || r.name : r.name}
                      </span>
                    </button>
                  ))}
              </div>
            ))
          )
        ) : (
          <>
            {history.length > 0 && (
              <button
                onClick={clearHistory}
                className="mb-1 px-2 py-1 text-xs text-slate-400 hover:text-red-500"
              >
                清空历史
              </button>
            )}
            {history.length === 0 ? (
              <p className="p-2 text-xs text-slate-400">还没有历史记录。</p>
            ) : (
              history.map((h) => (
                <button
                  key={h.id}
                  onClick={() => openRequest(h.request)}
                  className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-slate-200"
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      h.status !== null && h.status < 400
                        ? "bg-green-500"
                        : "bg-red-500"
                    }`}
                  />
                  <span className="w-12 shrink-0 font-mono text-[10px] text-slate-500">
                    {h.request.method}
                  </span>
                  <span className="truncate text-sm text-slate-700">
                    {h.request.url || "(empty url)"}
                  </span>
                </button>
              ))
            )}
          </>
        )}
      </div>
    </aside>
  );
}
