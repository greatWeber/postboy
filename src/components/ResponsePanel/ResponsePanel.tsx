import { useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { json } from "@codemirror/lang-json";
import { oneDark } from "@codemirror/theme-one-dark";
import type { RequestTab } from "../../stores/tabs";
import { useTheme } from "../../lib/theme";
import { copyText } from "../../lib/clipboard";
import {
  ERROR_HINTS,
  decodeResponseBody,
  formatBytes,
  prettyJson,
  statusColor,
} from "../../lib/http";

type ViewTab = "body" | "headers";
type BodyMode = "pretty" | "raw" | "preview";

export default function ResponsePanel({ tab }: { tab: RequestTab }) {
  const [view, setView] = useState<ViewTab>("body");
  const [mode, setMode] = useState<BodyMode>("pretty");
  const [copied, setCopied] = useState(false);
  const [theme] = useTheme();
  const r = tab.response;

  const text = useMemo(
    () => (r ? decodeResponseBody(r.bodyBase64, r.contentType) : ""),
    [r],
  );
  const pretty = useMemo(() => (text ? prettyJson(text) : null), [text]);

  const tabCls = (active: boolean) =>
    `px-3 py-2 text-sm ${
      active
        ? "border-b-2 border-indigo-600 font-medium text-indigo-600"
        : "text-slate-500 hover:text-slate-800"
    }`;

  const modeCls = (m: BodyMode) =>
    `rounded px-2 py-0.5 text-xs ${
      mode === m ? "bg-indigo-600 text-white" : "text-slate-500 hover:text-slate-800"
    }`;

  return (
    <section className="flex h-[45%] flex-none flex-col border-t border-slate-200">
      {/* meta bar */}
      <div className="flex flex-none items-center gap-3 px-3 py-2 text-sm">
        <span className="font-medium text-slate-700">Response</span>
        {tab.sending && (
          <span className="animate-pulse text-xs text-indigo-500">Sending…</span>
        )}
        {tab.error && (
          <span className="flex items-center gap-2 overflow-hidden">
            <span className="rounded border border-red-200 bg-red-50 px-2 py-0.5 font-mono text-xs text-red-600">
              {tab.error.kind}
            </span>
            <span className="truncate text-xs text-slate-500" title={tab.error.message}>
              {ERROR_HINTS[tab.error.kind] ?? tab.error.message}
            </span>
          </span>
        )}
        {r && (
          <>
            <span
              className={`rounded border px-2 py-0.5 font-mono text-xs font-semibold ${statusColor(r.status)}`}
            >
              {r.status} {r.statusText}
            </span>
            <span className="text-xs text-slate-500">{r.timeMs} ms</span>
            <span className="text-xs text-slate-500">{formatBytes(r.sizeBytes)}</span>
            {r.truncated && (
              <span className="text-xs text-amber-600">
                truncated (10 MB limit)
              </span>
            )}
            <button
              onClick={async () => {
                if (await copyText(text)) {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }
              }}
              className="ml-auto rounded border border-slate-200 px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-50"
            >
              {copied ? "Copied ✓" : "Copy body"}
            </button>
          </>
        )}
        {!r && !tab.error && !tab.sending && (
          <span className="text-xs text-slate-400">
            点击 Send 查看响应（⌘Enter）
          </span>
        )}
      </div>

      {r && (
        <>
          <div className="flex flex-none items-center justify-between border-b border-slate-200 px-3">
            <div className="flex">
              <button onClick={() => setView("body")} className={tabCls(view === "body")}>
                Body
              </button>
              <button
                onClick={() => setView("headers")}
                className={tabCls(view === "headers")}
              >
                Headers ({r.headers.length})
              </button>
            </div>
            {view === "body" && (
              <div className="flex gap-1">
                <button onClick={() => setMode("pretty")} className={modeCls("pretty")}>
                  Pretty
                </button>
                <button onClick={() => setMode("raw")} className={modeCls("raw")}>
                  Raw
                </button>
                <button
                  onClick={() => setMode("preview")}
                  className={modeCls("preview")}
                >
                  Preview
                </button>
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-auto">
            {view === "headers" ? (
              <table className="w-full text-left font-mono text-xs">
                <tbody>
                  {r.headers.map(([k, v], i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="w-1/3 py-1 pr-4 align-top font-semibold break-all text-slate-600">
                        {k}
                      </td>
                      <td className="py-1 break-all text-slate-800">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : mode === "pretty" ? (
              <div className="h-full">
                <CodeMirror
                  value={pretty ?? text}
                  editable={false}
                  extensions={[
                    ...(pretty ? [json()] : []),
                    ...(theme === "dark" ? [oneDark] : []),
                  ]}
                  height="100%"
                  basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: false }}
                />
              </div>
            ) : mode === "raw" ? (
              <pre className="p-3 font-mono text-xs whitespace-pre-wrap text-slate-800">
                {text}
              </pre>
            ) : r.contentType.startsWith("image/") ? (
              <div className="p-3">
                <img
                  src={`data:${r.contentType};base64,${r.bodyBase64}`}
                  alt="response preview"
                  className="max-w-full rounded border border-slate-200"
                />
              </div>
            ) : r.contentType.includes("html") ? (
              <iframe
                title="HTML preview"
                srcDoc={text}
                sandbox=""
                className="h-full w-full bg-white"
              />
            ) : (
              <p className="p-3 text-sm text-slate-400">
                No preview available for {r.contentType}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
