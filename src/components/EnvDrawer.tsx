import { useEffect, useRef, useState } from "react";
import { useEnv } from "../stores/env";
import type { KeyValue } from "../types";
import KeyValueTable from "./RequestPanel/KeyValueTable";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function EnvDrawer({ open, onClose }: Props) {
  const environments = useEnv((s) => s.environments);
  const activeEnvId = useEnv((s) => s.activeEnvId);
  const addEnvironment = useEnv((s) => s.addEnvironment);
  const removeEnvironment = useEnv((s) => s.removeEnvironment);
  const updateEnvironment = useEnv((s) => s.updateEnvironment);
  const setActiveEnv = useEnv((s) => s.setActiveEnv);
  const importEnvironment = useEnv((s) => s.importEnvironment);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const onImportFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text()) as {
        name?: string;
        values?: { key?: string; value?: string; enabled?: boolean }[];
      };
      const variables: KeyValue[] = (data.values ?? [])
        .filter((v) => v.key)
        .map((v) => ({
          id: crypto.randomUUID(),
          key: v.key ?? "",
          value: v.value ?? "",
          enabled: v.enabled !== false,
        }));
      const name =
        data.name || file.name.replace(/\.json$/i, "") || "Imported Environment";
      importEnvironment(name, variables);
      setMsg(`已导入环境「${name}」：${variables.length} 个变量`);
    } catch {
      setMsg("导入失败：不是有效的 Postman 环境 JSON");
    }
    setTimeout(() => setMsg(null), 5000);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="absolute top-0 right-0 flex h-full w-[480px] flex-col bg-white shadow-2xl">
        <div className="flex flex-none items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-800">Environments</h2>
          <div className="flex items-center gap-1">
            <button
              onClick={() => fileRef.current?.click()}
              className="rounded px-2 py-1 text-xs text-indigo-600 hover:bg-indigo-50"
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
            <button
              onClick={onClose}
              className="rounded px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        </div>
        {msg && (
          <p className="flex-none border-b border-slate-100 px-4 py-2 text-xs text-slate-500">
            {msg}
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-auto p-4">
          {environments.length === 0 && (
            <p className="mb-3 text-xs leading-5 text-slate-400">
              还没有环境。创建一个（比如 dev / uat / prod），把常用的
              baseUrl、token 等存成变量，请求里用 {"{{变量名}}"} 引用。
            </p>
          )}
          {environments.map((env) => {
            const isActive = env.id === activeEnvId;
            return (
              <div
                key={env.id}
                className={`mb-3 rounded-lg border ${
                  isActive
                    ? "border-indigo-300 ring-2 ring-indigo-100"
                    : "border-slate-200"
                }`}
              >
                <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
                  <input
                    type="radio"
                    checked={isActive}
                    onClick={() => setActiveEnv(isActive ? null : env.id)}
                    onChange={() => {}}
                    title="设为当前环境（再点一次取消）"
                    className="accent-indigo-600"
                  />
                  <input
                    value={env.name}
                    onChange={(e) =>
                      updateEnvironment(env.id, { name: e.target.value })
                    }
                    className="min-w-0 flex-1 rounded border border-transparent px-1.5 py-1 text-sm font-medium hover:border-slate-200 focus:border-indigo-400 focus:outline-none"
                  />
                  {isActive && (
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-medium text-indigo-600">
                      当前
                    </span>
                  )}
                  <button
                    onClick={() => removeEnvironment(env.id)}
                    className="px-1 text-xs text-slate-400 hover:text-red-500"
                    aria-label="Delete environment"
                  >
                    ✕
                  </button>
                </div>
                <div className="p-3">
                  <KeyValueTable
                    rows={env.variables}
                    onChange={(variables) =>
                      updateEnvironment(env.id, { variables })
                    }
                    keyPlaceholder="变量名"
                    valuePlaceholder="值"
                  />
                </div>
              </div>
            );
          })}
          <button
            onClick={addEnvironment}
            className="rounded px-2 py-1 text-xs text-indigo-600 hover:bg-indigo-50"
          >
            + Add environment
          </button>
        </div>

        <div className="flex-none border-t border-slate-200 px-4 py-3 text-xs leading-5 text-slate-400">
          在 URL / Params / Headers / Body / Auth 里用{" "}
          <code className="font-mono">{"{{变量名}}"}</code>{" "}
          引用变量，发送时自动替换为当前环境的值；History 记录替换前的原始请求。
        </div>
      </div>
    </div>
  );
}
