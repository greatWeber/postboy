import { useRef, useState } from "react";
import type { HttpRequest } from "../types";
import { useCollections } from "../stores/collections";
import { useHistory } from "../stores/history";
import { openRequest } from "../stores/tabs";
import { parsePostmanCollection } from "../lib/postman";

type Section = "collections" | "history";

export default function Sidebar() {
  const collections = useCollections((s) => s.collections);
  const addCollection = useCollections((s) => s.addCollection);
  const history = useHistory((s) => s.entries);
  const clearHistory = useHistory((s) => s.clear);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [section, setSection] = useState<Section>("collections");

  const onImportFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const { collection, stats } = parsePostmanCollection(
        JSON.parse(await file.text()),
      );
      addCollection(collection);
      setImportMsg(
        `已导入「${collection.name}」：${stats.requests} 个请求${
          stats.skipped > 0 ? `，跳过 ${stats.skipped} 项` : ""
        }`,
      );
    } catch {
      setImportMsg("导入失败：不是有效的 Postman Collection v2.1 JSON");
    }
    setTimeout(() => setImportMsg(null), 5000);
  };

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
        {section === "collections" && (
          <>
            <div className="flex items-center justify-between px-2 py-1">
              <span className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                Collections
              </span>
              <button
                onClick={() => fileRef.current?.click()}
                className="rounded px-1.5 py-0.5 text-xs text-indigo-600 hover:bg-indigo-50"
              >
                Import
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => void onImportFile(e)}
              />
            </div>
            {importMsg && (
              <p className="px-2 pb-1 text-[11px] leading-4 text-slate-500">
                {importMsg}
              </p>
            )}
            {collections.length === 0 ? (
              <p className="p-2 text-xs leading-5 text-slate-400">
                还没有集合。发送请求后点击 Save，或从 Postman 导出 JSON 后点
                Import 导入。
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
            )}
          </>
        )}

        {section === "history" &&
          (history.length === 0 ? (
            <p className="p-2 text-xs text-slate-400">还没有历史记录。</p>
          ) : (
            <>
              <button
                onClick={clearHistory}
                className="mb-1 px-2 py-1 text-xs text-slate-400 hover:text-red-500"
              >
                清空历史
              </button>
              {history.map((h) => (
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
              ))}
            </>
          ))}
      </div>
    </aside>
  );
}
