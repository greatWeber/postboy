import type {
  Auth,
  Collection,
  CollectionFolder,
  HttpRequest,
  KeyValue,
  Method,
  RawType,
  RequestBody,
} from "../types";

const METHODS: Method[] = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
];

// --- minimal Postman v2.1 shapes ---

interface PMKeyValue {
  key?: string;
  value?: string;
  disabled?: boolean;
  type?: string;
}

interface PMUrl {
  raw?: string;
  query?: PMKeyValue[];
}

interface PMRequest {
  method?: string;
  url?: string | PMUrl;
  header?: PMKeyValue[];
  body?: {
    mode?: string;
    raw?: string;
    urlencoded?: PMKeyValue[];
    formdata?: PMKeyValue[];
    options?: { raw?: { language?: string } };
  };
  auth?: {
    type?: string;
    bearer?: { token?: string }[];
    basic?: { username?: string; password?: string }[];
  };
}

interface PMItem {
  name?: string;
  request?: PMRequest;
  item?: PMItem[];
}

interface PMCollection {
  info?: { name?: string };
  auth?: PMRequest["auth"];
  item?: PMItem[];
}

// --- mapping ---

function toRows(rows: PMKeyValue[] | undefined): KeyValue[] {
  return (rows ?? [])
    .filter((r) => r.key)
    .map((r) => ({
      id: crypto.randomUUID(),
      key: r.key ?? "",
      value: r.value ?? "",
      enabled: !r.disabled,
    }));
}

function mapAuth(auth: PMRequest["auth"] | undefined): Auth {
  if (!auth?.type) return { kind: "none" };
  if (auth.type === "bearer") {
    return { kind: "bearer", token: auth.bearer?.[0]?.token ?? "" };
  }
  if (auth.type === "basic") {
    return {
      kind: "basic",
      username: auth.basic?.[0]?.username ?? "",
      password: auth.basic?.[0]?.password ?? "",
    };
  }
  return { kind: "none" };
}

function guessRawType(raw: string): RawType {
  if (!raw.trim()) return "text";
  try {
    JSON.parse(raw);
    return "json";
  } catch {
    return "text";
  }
}

function mapBody(req: PMRequest): RequestBody {
  const body = req.body;
  if (!body || !body.mode || body.mode === "none") return { kind: "none" };
  if (body.mode === "urlencoded") {
    return { kind: "urlencoded", params: toRows(body.urlencoded) };
  }
  if (body.mode === "formdata") {
    // file entries are skipped (not supported yet)
    const params = toRows(
      (body.formdata ?? []).filter((f) => f.type !== "file"),
    );
    return { kind: "form-data", params };
  }
  if (body.mode === "raw") {
    const lang = body.options?.raw?.language;
    const rawType: RawType =
      lang === "json"
        ? "json"
        : lang === "xml"
          ? "xml"
          : lang === "html"
            ? "html"
            : guessRawType(body.raw ?? "");
    return { kind: "raw", rawType, raw: body.raw ?? "" };
  }
  return { kind: "none" };
}

function mapRequest(item: PMItem, defaultAuth: Auth): HttpRequest | null {
  const r = item.request;
  if (!r || typeof r !== "object") return null;
  const url = typeof r.url === "string" ? r.url : (r.url?.raw ?? "");
  const rawMethod = (r.method ?? "GET").toUpperCase();
  const method: Method = METHODS.includes(rawMethod as Method)
    ? (rawMethod as Method)
    : "GET";
  return {
    id: crypto.randomUUID(),
    name: item.name || url || "Untitled",
    method,
    url,
    params: toRows(typeof r.url === "object" ? r.url?.query : []),
    headers: toRows(r.header),
    body: mapBody(r),
    auth: r.auth ? mapAuth(r.auth) : defaultAuth,
  };
}

export interface ImportStats {
  requests: number;
  skipped: number;
}

/**
 * Parse a Postman Collection v2.1 JSON. Nested folders are flattened into
 * their top-level parent folder; file-formdata entries and unsupported auth
 * types are skipped (counted in stats.skipped only for unmappable requests).
 */
export function parsePostmanCollection(
  json: unknown,
): { collection: Collection; stats: ImportStats } {
  const pm = json as PMCollection;
  const stats: ImportStats = { requests: 0, skipped: 0 };
  const defaultAuth = mapAuth(pm.auth);

  const collectInto = (
    folder: CollectionFolder,
    list: PMItem[],
  ): void => {
    for (const it of list ?? []) {
      if (it.request) {
        const req = mapRequest(it, defaultAuth);
        if (req) {
          folder.items.push(req);
          stats.requests++;
        } else {
          stats.skipped++;
        }
      } else if (it.item) {
        collectInto(folder, it.item);
      } else {
        stats.skipped++;
      }
    }
  };

  const items: (CollectionFolder | HttpRequest)[] = [];
  for (const it of pm.item ?? []) {
    if (it.request) {
      const req = mapRequest(it, defaultAuth);
      if (req) {
        items.push(req);
        stats.requests++;
      } else {
        stats.skipped++;
      }
    } else if (it.item) {
      const folder: CollectionFolder = {
        id: crypto.randomUUID(),
        type: "folder",
        name: it.name ?? "Folder",
        items: [],
      };
      collectInto(folder, it.item);
      items.push(folder);
    } else {
      stats.skipped++;
    }
  }

  return {
    collection: {
      id: crypto.randomUUID(),
      name: pm.info?.name || "Imported Collection",
      items,
    },
    stats,
  };
}
