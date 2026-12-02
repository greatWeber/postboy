export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export function decodeResponseBody(base64: string, contentType: string): string {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const charset = /charset=([\w-]+)/i.exec(contentType)?.[1];
  try {
    return new TextDecoder(charset ?? "utf-8").decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

export function prettyJson(text: string): string | null {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return null;
  }
}

export function statusColor(status: number): string {
  if (status < 300) return "border-green-200 bg-green-50 text-green-700";
  if (status < 400) return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-red-200 bg-red-50 text-red-700";
}

export const ERROR_HINTS: Record<string, string> = {
  timeout: "请求超时（30s），服务端未响应",
  dns: "DNS 解析失败，请检查域名是否正确",
  connect: "无法连接到服务器，请检查地址和端口",
  tls: "TLS/证书错误（自签证书暂不支持跳过）",
  canceled: "请求已取消",
  invalidUrl: "URL 无效，仅支持 http/https",
  other: "请求失败",
};
