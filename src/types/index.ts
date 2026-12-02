export type Method =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS";

export interface KeyValue {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export type RawType = "json" | "text" | "xml" | "html";

export type RequestBody =
  | { kind: "none" }
  | { kind: "form-data"; params: KeyValue[] }
  | { kind: "urlencoded"; params: KeyValue[] }
  | { kind: "raw"; rawType: RawType; raw: string };

export type Auth =
  | { kind: "none" }
  | { kind: "bearer"; token: string }
  | { kind: "basic"; username: string; password: string };

export interface HttpRequest {
  id: string;
  name: string;
  method: Method;
  url: string;
  params: KeyValue[];
  headers: KeyValue[];
  body: RequestBody;
  auth: Auth;
}

export interface HttpResponse {
  requestId: string;
  status: number;
  statusText: string;
  headers: [string, string][];
  timeMs: number;
  sizeBytes: number;
  bodyBase64: string;
  contentType: string;
  truncated: boolean;
}

export type ErrorKind =
  | "timeout"
  | "dns"
  | "connect"
  | "tls"
  | "canceled"
  | "tooLarge"
  | "invalidUrl"
  | "other";

export interface AppError {
  kind: ErrorKind;
  message: string;
}

export interface CollectionFolder {
  id: string;
  type: "folder";
  name: string;
  items: HttpRequest[];
}

export interface Collection {
  id: string;
  name: string;
  items: (CollectionFolder | HttpRequest)[];
}

export interface HistoryEntry {
  id: string;
  request: HttpRequest;
  status: number | null;
  timeMs: number;
  createdAt: number;
}

export interface Environment {
  id: string;
  name: string;
  variables: KeyValue[];
  active: boolean;
}
