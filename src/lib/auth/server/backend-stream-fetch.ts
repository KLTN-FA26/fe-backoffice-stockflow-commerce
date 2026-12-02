import "server-only";

import { LONG_RUNNING_TIMEOUT_MS } from "@/constants/auth";

import { BACKEND_ACCEPT_LANGUAGE, backendUrl } from "./backend";

/**
 * Gọi BE cho một stream (route BFF `assistant-stream`, kế hoạch v2 §1b; quyết định 7 của chủ dự án). `backendFetch`
 * KHÔNG đổi và không dùng được ở đây: nó gắn timeout theo `LONG_RUNNING_ROUTES` (đường dẫn stream không có → 15 s,
 * cắt giữa câu trả lời) và tự đặt `signal` (trình duyệt ngắt thì lệnh lên BE không bị huỷ).
 *
 * Giữ ĐỦ những gì `backendFetch` làm với BE thật: cùng `backendUrl(path)`, `Accept-Language: vi`
 * (`BACKEND_ACCEPT_LANGUAGE`), `cache: "no-store"`, `redirect: "manual"`. Thêm việc huỷ: tín hiệu là
 * `AbortSignal.any([request.signal, AbortSignal.timeout(LONG_RUNNING_TIMEOUT_MS)])` (trình duyệt ngắt HOẶC hết 120 s),
 * cộng `cancel` của người gọi (BFF tự cắt stream khi gặp token). Chế độ mock không đi qua đây (route trả SSE mock).
 */
export function backendStreamFetch(
  path: string,
  init: Omit<RequestInit, "signal" | "cache" | "redirect">,
  request: Pick<Request, "signal">,
  cancel?: AbortSignal,
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Accept-Language", BACKEND_ACCEPT_LANGUAGE);
  const signals = [request.signal, AbortSignal.timeout(LONG_RUNNING_TIMEOUT_MS)];
  if (cancel) signals.push(cancel);
  return fetch(backendUrl(path), {
    ...init,
    headers,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.any(signals),
  });
}
