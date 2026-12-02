import type { HttpRequest, RawType } from "../types";

const RAW_CONTENT_TYPE: Record<RawType, string> = {
  json: "application/json",
  text: "text/plain",
  xml: "application/xml",
  html: "text/html",
};

function shellQuote(s: string): string {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

/** Generate a POSIX-shell cURL command from a request (variables kept as-is). */
export function toCurl(req: HttpRequest): string {
  const parts: string[] = ["curl"];

  let url = req.url;
  const params = req.params.filter((p) => p.enabled && p.key);
  if (params.length > 0) {
    const sep = url.includes("?") ? "&" : "?";
    url +=
      sep +
      params
        .map((p) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`)
        .join("&");
  }

  if (req.method !== "GET") parts.push("-X", req.method);
  parts.push(shellQuote(url));

  for (const h of req.headers.filter((h) => h.enabled && h.key)) {
    parts.push("-H", shellQuote(`${h.key}: ${h.value}`));
  }

  if (req.auth.kind === "bearer") {
    parts.push("-H", shellQuote(`Authorization: Bearer ${req.auth.token}`));
  } else if (req.auth.kind === "basic") {
    parts.push("-u", shellQuote(`${req.auth.username}:${req.auth.password}`));
  }

  const body = req.body;
  if (body.kind === "raw") {
    const hasCt = req.headers.some(
      (h) => h.enabled && h.key.toLowerCase() === "content-type",
    );
    if (!hasCt) {
      parts.push("-H", shellQuote(`Content-Type: ${RAW_CONTENT_TYPE[body.rawType]}`));
    }
    parts.push("-d", shellQuote(body.raw));
  } else if (body.kind === "urlencoded") {
    const encoded = body.params
      .filter((p) => p.enabled && p.key)
      .map((p) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`)
      .join("&");
    parts.push("--data-urlencoded", shellQuote(encoded));
  } else if (body.kind === "form-data") {
    for (const p of body.params.filter((p) => p.enabled && p.key)) {
      parts.push("-F", shellQuote(`${p.key}=${p.value}`));
    }
  }

  return parts.join(" \\\n  ");
}
