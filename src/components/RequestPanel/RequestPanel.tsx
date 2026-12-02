import { useEffect, useRef, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { json } from "@codemirror/lang-json";
import { oneDark } from "@codemirror/theme-one-dark";
import type { AppError, Auth, HttpRequest, KeyValue, Method, RawType, RequestBody } from "../../types";
import type { RequestTab } from "../../stores/tabs";
import { useTabs } from "../../stores/tabs";
import { useCollections } from "../../stores/collections";
import { useHistory } from "../../stores/history";
import { useTheme } from "../../lib/theme";
import { cancelRequest, sendRequest } from "../../lib/ipc";
import { toCurl } from "../../lib/curl";
import { copyText } from "../../lib/clipboard";
import { resolveRequest } from "../../lib/variables";
import { convertBody } from "../../lib/body";
import { useEnv, activeVariables } from "../../stores/env";
import EnvDrawer from "../EnvDrawer";
import KeyValueTable from "./KeyValueTable";

const METHODS: Method[] = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
];

type SubTab = "params" | "headers" | "body" | "auth";

const inputCls =
  "rounded border border-slate-200 px-2 py-1 text-sm focus:border-indigo-400 focus:outline-none";

export default function RequestPanel({ tab }: { tab: RequestTab }) {
  const updateTab = useTabs((s) => s.updateTab);
  const saveRequest = useCollections((s) => s.saveRequest);
  const addHistory = useHistory((s) => s.add);
  const [subTab, setSubTab] = useState<SubTab>("params");
  const [justSaved, setJustSaved] = useState(false);
  const [curlCopied, setCurlCopied] = useState(false);
  const [envOpen, setEnvOpen] = useState(false);
  const environments = useEnv((s) => s.environments);
  const activeEnvId = useEnv((s) => s.activeEnvId);
  const activeEnv = environments.find((e) => e.id === activeEnvId) ?? null;

  const patch = (p: Partial<HttpRequest>) => updateTab(tab.id, p);

  const send = async () => {
    if (tab.sending) return;
    const { response: _r, error: _e, sending: _s, ...rawRequest } = tab;
    const request = resolveRequest(rawRequest, activeVariables());
    updateTab(tab.id, { sending: true, response: null, error: null });
    try {
      const response = await sendRequest(request);
      updateTab(tab.id, { response, error: null });
      addHistory(rawRequest, response.status, response.timeMs);
    } catch (err) {
      updateTab(tab.id, { error: err as AppError });
      addHistory(rawRequest, null, 0);
    } finally {
      updateTab(tab.id, { sending: false });
    }
  };

  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    const handler = () => void sendRef.current();
    window.addEventListener("postboy:send", handler);
    return () => window.removeEventListener("postboy:send", handler);
  }, []);

  const save = () => {
    const fallbackName = tab.url ? `${tab.method} ${tab.url}` : "Untitled request";
    const name = tab.name !== "Untitled" ? tab.name : fallbackName;
    const { response: _r, error: _e, sending: _s, ...request } = tab;
    saveRequest({ ...request, name });
    patch({ name });
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1500);
  };

  const paramCount = tab.params.filter((p) => p.enabled && p.key).length;
  const headerCount = tab.headers.filter((h) => h.enabled && h.key).length;

  const subTabCls = (t: SubTab) =>
    `px-3 py-2 text-sm capitalize ${
      subTab === t
        ? "border-b-2 border-indigo-600 font-medium text-indigo-600"
        : "text-slate-500 hover:text-slate-800"
    }`;

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      {/* method + url + actions */}
      <div className="flex flex-none items-center gap-2 border-b border-slate-200 p-3">
        <select
          value={tab.method}
          onChange={(e) => patch({ method: e.target.value as Method })}
          className={`w-28 font-mono text-sm font-semibold ${
            tab.method === "GET"
              ? "text-green-600"
              : tab.method === "POST"
                ? "text-amber-600"
                : "text-indigo-600"
          }`}
        >
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <input
          value={tab.url}
          onChange={(e) => patch({ url: e.target.value })}
          placeholder="https://api.example.com/users"
          className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-indigo-500 focus:outline-none"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
              e.preventDefault();
              void sendRef.current();
            }
          }}
        />
        {tab.sending ? (
          <button
            onClick={() => void cancelRequest(tab.id)}
            className="rounded-md bg-red-500 px-5 py-1.5 text-sm font-medium text-white hover:bg-red-600"
          >
            Cancel
          </button>
        ) : (
          <button
            onClick={() => void send()}
            className="rounded-md bg-indigo-600 px-5 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Send
          </button>
        )}
        <button
          onClick={save}
          title="Save to collection"
          className={`rounded-md border px-3 py-1.5 text-sm ${
            justSaved
              ? "border-green-300 bg-green-50 text-green-600"
              : "border-slate-300 text-slate-600 hover:bg-slate-50"
          }`}
        >
          {justSaved ? "Saved ✓" : "Save"}
        </button>
        <button
          onClick={async () => {
            const ok = await copyText(toCurl(tab));
            if (ok) {
              setCurlCopied(true);
              setTimeout(() => setCurlCopied(false), 1500);
            }
          }}
          title="Copy as cURL"
          className={`rounded-md border px-3 py-1.5 text-sm ${
            curlCopied
              ? "border-green-300 bg-green-50 text-green-600"
              : "border-slate-300 text-slate-600 hover:bg-slate-50"
          }`}
        >
          {curlCopied ? "Copied ✓" : "cURL"}
        </button>
      </div>

      {/* sub tabs */}
      <div className="flex flex-none gap-1 border-b border-slate-200 px-3">
        <button onClick={() => setSubTab("params")} className={subTabCls("params")}>
          Params{paramCount > 0 && ` (${paramCount})`}
        </button>
        <button onClick={() => setSubTab("headers")} className={subTabCls("headers")}>
          Headers{headerCount > 0 && ` (${headerCount})`}
        </button>
        <button onClick={() => setSubTab("body")} className={subTabCls("body")}>
          Body
        </button>
        <button onClick={() => setSubTab("auth")} className={subTabCls("auth")}>
          Auth
        </button>
        <button
          onClick={() => setEnvOpen(true)}
          className="ml-auto self-center rounded px-2 py-1 text-xs text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
          title="管理环境变量"
        >
          {activeEnv ? `◐ ${activeEnv.name}` : "◐ no environment"}
        </button>
      </div>

      {/* sub tab content */}
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {subTab === "params" && (
          <KeyValueTable
            rows={tab.params}
            onChange={(params: KeyValue[]) => patch({ params })}
            keyPlaceholder="query param"
          />
        )}
        {subTab === "headers" && (
          <KeyValueTable
            rows={tab.headers}
            onChange={(headers: KeyValue[]) => patch({ headers })}
          />
        )}
        {subTab === "body" && (
          <BodyEditor body={tab.body} onChange={(body) => patch({ body })} />
        )}
        {subTab === "auth" && (
          <AuthEditor auth={tab.auth} onChange={(auth) => patch({ auth })} />
        )}
      </div>

      <EnvDrawer open={envOpen} onClose={() => setEnvOpen(false)} />
    </section>
  );
}

function BodyEditor({
  body,
  onChange,
}: {
  body: RequestBody;
  onChange: (b: RequestBody) => void;
}) {
  const selectCls = `${inputCls} w-44`;
  const [theme] = useTheme();
  let jsonError: string | null = null;
  if (body.kind === "raw" && body.rawType === "json" && body.raw.trim()) {
    try {
      JSON.parse(body.raw);
    } catch (e) {
      jsonError = (e as Error).message;
    }
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <select
          value={body.kind}
          onChange={(e) => {
            const kind = e.target.value as "none" | "form-data" | "urlencoded" | "raw";
            onChange(
              convertBody(
                body,
                kind,
                kind === "raw"
                  ? "rawType" in body
                    ? body.rawType
                    : "json"
                  : undefined,
              ),
            );
          }}
          className={selectCls}
        >
          <option value="none">none</option>
          <option value="form-data">form-data</option>
          <option value="urlencoded">x-www-form-urlencoded</option>
          <option value="raw">raw</option>
        </select>
        {body.kind === "raw" && (
          <select
            value={body.rawType}
            onChange={(e) =>
              onChange({ ...body, rawType: e.target.value as RawType })
            }
            className={inputCls}
          >
            <option value="json">JSON</option>
            <option value="text">Text</option>
            <option value="xml">XML</option>
            <option value="html">HTML</option>
          </select>
        )}
      </div>
      {body.kind === "raw" && (
        <>
          <div className="overflow-hidden rounded border border-slate-200">
            <CodeMirror
              value={body.raw}
              onChange={(raw) => onChange({ ...body, raw })}
              extensions={[
              ...(body.rawType === "json" ? [json()] : []),
              ...(theme === "dark" ? [oneDark] : []),
            ]}
              height="260px"
              basicSetup={{ lineNumbers: true, foldGutter: false }}
            />
          </div>
          {jsonError && (
            <p className="text-xs text-red-500">JSON 语法错误：{jsonError}</p>
          )}
        </>
      )}
      {(body.kind === "form-data" || body.kind === "urlencoded") && (
        <KeyValueTable
          rows={body.params}
          onChange={(params) => onChange({ ...body, params })}
        />
      )}
    </div>
  );
}

function AuthEditor({
  auth,
  onChange,
}: {
  auth: Auth;
  onChange: (a: Auth) => void;
}) {
  return (
    <div className="flex max-w-md flex-col gap-2">
      <select
        value={auth.kind}
        onChange={(e) => {
          const kind = e.target.value as Auth["kind"];
          if (kind === "none") onChange({ kind: "none" });
          else if (kind === "bearer")
            onChange({ kind: "bearer", token: "token" in auth ? auth.token : "" });
          else
            onChange({
              kind: "basic",
              username: "username" in auth ? auth.username : "",
              password: "password" in auth ? auth.password : "",
            });
        }}
        className={inputCls}
      >
        <option value="none">No Auth</option>
        <option value="bearer">Bearer Token</option>
        <option value="basic">Basic Auth</option>
      </select>
      {auth.kind === "bearer" && (
        <input
          value={auth.token}
          onChange={(e) => onChange({ ...auth, token: e.target.value })}
          placeholder="Token"
          className={inputCls}
        />
      )}
      {auth.kind === "basic" && (
        <>
          <input
            value={auth.username}
            onChange={(e) => onChange({ ...auth, username: e.target.value })}
            placeholder="Username"
            className={inputCls}
          />
          <input
            type="password"
            value={auth.password}
            onChange={(e) => onChange({ ...auth, password: e.target.value })}
            placeholder="Password"
            className={inputCls}
          />
        </>
      )}
      <p className="text-xs text-slate-400">
        Auth 会在发送时自动转换为请求头（Authorization）。
      </p>
    </div>
  );
}
