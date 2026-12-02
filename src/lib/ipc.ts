import { invoke } from "@tauri-apps/api/core";
import type { AppError, HttpRequest, HttpResponse } from "../types";

function normalizeError(e: unknown): AppError {
  if (typeof e === "object" && e !== null && "kind" in e && "message" in e) {
    return e as AppError;
  }
  return {
    kind: "other",
    message: typeof e === "string" ? e : JSON.stringify(e),
  };
}

export async function sendRequest(request: HttpRequest): Promise<HttpResponse> {
  try {
    return await invoke<HttpResponse>("send_request", { request });
  } catch (e) {
    throw normalizeError(e);
  }
}

export function cancelRequest(requestId: string): Promise<boolean> {
  return invoke<boolean>("cancel_request", { requestId });
}
