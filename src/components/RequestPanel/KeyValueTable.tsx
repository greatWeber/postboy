import type { KeyValue } from "../../types";

interface Props {
  rows: KeyValue[];
  onChange: (rows: KeyValue[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
}

const inputCls =
  "flex-1 rounded border border-slate-200 px-2 py-1 text-sm font-mono focus:border-indigo-400 focus:outline-none";

export default function KeyValueTable({
  rows,
  onChange,
  keyPlaceholder = "Key",
  valuePlaceholder = "Value",
}: Props) {
  const update = (id: string, patch: Partial<KeyValue>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id: string) => onChange(rows.filter((r) => r.id !== id));
  const add = () =>
    onChange([
      ...rows,
      { id: crypto.randomUUID(), key: "", value: "", enabled: true },
    ]);

  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((row) => (
        <div key={row.id} className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={row.enabled}
            onChange={(e) => update(row.id, { enabled: e.target.checked })}
            className="h-3.5 w-3.5 accent-indigo-600"
          />
          <input
            value={row.key}
            onChange={(e) => update(row.id, { key: e.target.value })}
            placeholder={keyPlaceholder}
            className={inputCls}
          />
          <input
            value={row.value}
            onChange={(e) => update(row.id, { value: e.target.value })}
            placeholder={valuePlaceholder}
            className={inputCls}
          />
          <button
            onClick={() => remove(row.id)}
            className="rounded px-1.5 py-1 text-xs text-slate-400 hover:bg-red-50 hover:text-red-500"
            aria-label="Remove row"
          >
            ✕
          </button>
        </div>
      ))}
      <button
        onClick={add}
        className="self-start rounded px-2 py-1 text-xs text-indigo-600 hover:bg-indigo-50"
      >
        + Add
      </button>
    </div>
  );
}
