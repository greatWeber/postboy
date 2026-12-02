import type { KeyValue, RawType, RequestBody } from "../types";

function mkRow(key: string, value: string): KeyValue {
  return { id: crypto.randomUUID(), key, value, enabled: true };
}

/** Serialize enabled params as a pretty-printed JSON object (dup keys become arrays). */
export function paramsToJson(params: KeyValue[]): string {
  const obj: Record<string, unknown> = {};
  for (const p of params.filter((p) => p.enabled && p.key)) {
    if (p.key in obj) {
      const existing = obj[p.key];
      obj[p.key] = Array.isArray(existing)
        ? [...existing, p.value]
        : [existing, p.value];
    } else {
      obj[p.key] = p.value;
    }
  }
  return JSON.stringify(obj, null, 2);
}

/** Serialize enabled params as "k=v" lines. */
export function paramsToText(params: KeyValue[]): string {
  return params
    .filter((p) => p.enabled && p.key)
    .map((p) => `${p.key}=${p.value}`)
    .join("\n");
}

/** Best-effort parse of raw text into key-value rows:
 *  JSON object → entries; otherwise "k=v" lines separated by newline or &. */
export function rawToParams(raw: string): KeyValue[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      return Object.entries(parsed as Record<string, unknown>).map(([k, v]) =>
        mkRow(k, typeof v === "string" ? v : JSON.stringify(v)),
      );
    }
    return [mkRow("value", String(parsed))];
  } catch {
    // not JSON, fall through
  }
  const rows = trimmed
    .split(/\n|&/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf("=");
      return idx >= 0
        ? mkRow(line.slice(0, idx), line.slice(idx + 1))
        : mkRow("", line);
    });
  return rows.length > 0 ? rows : [mkRow("", trimmed)];
}

/**
 * Convert between body kinds, carrying data over as faithfully as possible:
 * - params ↔ params (form-data / urlencoded): kept as-is
 * - params → raw json: converted to a JSON object
 * - params → raw text/xml/html: converted to "k=v" lines
 * - raw json → params: parsed into entries (nested values are stringified)
 * - raw k=v text → params: split on newline / &
 * - raw → raw (sub-type switch): raw text kept as-is
 */
export function convertBody(
  prev: RequestBody,
  kind: "none" | "form-data" | "urlencoded" | "raw",
  rawType?: RawType,
): RequestBody {
  const paramsOf = (b: RequestBody): KeyValue[] =>
    b.kind === "form-data" || b.kind === "urlencoded" ? b.params : [];

  if (kind === "none") return { kind: "none" };

  if (kind === "form-data" || kind === "urlencoded") {
    let params = paramsOf(prev);
    if (params.length === 0 && prev.kind === "raw" && prev.raw.trim()) {
      params = rawToParams(prev.raw);
    }
    return { kind, params };
  }

  // target is raw
  const targetRawType: RawType =
    rawType ?? (prev.kind === "raw" ? prev.rawType : "json");
  const prevParams = paramsOf(prev);
  let raw = "";
  if (prevParams.length > 0) {
    raw =
      targetRawType === "json"
        ? paramsToJson(prevParams)
        : paramsToText(prevParams);
  } else if (prev.kind === "raw") {
    raw = prev.raw;
  }
  return { kind: "raw", rawType: targetRawType, raw };
}
