import type { HttpRequest, KeyValue } from "../types";

/** Replace {{var}} placeholders with values from the given variables. */
export function replaceVariables(text: string, vars: KeyValue[]): string {
  if (!text || !text.includes("{{")) return text;
  const map = new Map(
    vars.filter((v) => v.enabled && v.key).map((v) => [v.key, v.value]),
  );
  return text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (match, key: string) =>
    map.get(key) ?? match,
  );
}

/** Produce the effective request with all {{var}} placeholders resolved. */
export function resolveRequest(
  req: HttpRequest,
  vars: KeyValue[],
): HttpRequest {
  if (vars.length === 0) return req;
  const clone = structuredClone(req);
  clone.url = replaceVariables(clone.url, vars);
  for (const row of [...clone.params, ...clone.headers]) {
    row.key = replaceVariables(row.key, vars);
    row.value = replaceVariables(row.value, vars);
  }
  if (clone.body.kind === "raw") {
    clone.body.raw = replaceVariables(clone.body.raw, vars);
  } else if (clone.body.kind === "urlencoded" || clone.body.kind === "form-data") {
    for (const row of clone.body.params) {
      row.key = replaceVariables(row.key, vars);
      row.value = replaceVariables(row.value, vars);
    }
  }
  if (clone.auth.kind === "bearer") {
    clone.auth.token = replaceVariables(clone.auth.token, vars);
  } else if (clone.auth.kind === "basic") {
    clone.auth.username = replaceVariables(clone.auth.username, vars);
    clone.auth.password = replaceVariables(clone.auth.password, vars);
  }
  return clone;
}
