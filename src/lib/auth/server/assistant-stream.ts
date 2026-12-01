import "server-only";

import { NextResponse } from "next/server";

import { ASSISTANT_STREAM } from "@/constants/assistant";
import { ASSISTANT_STREAM_HTTP, ASSISTANT_STREAM_LIMITS } from "@/constants/assistant-stream";
import { AUTH_ERROR_CODES, LONG_RUNNING_TIMEOUT_MS, PROXY_ERROR_CODES } from "@/constants/auth";

import { IS_ASSISTANT_UI, IS_MOCK } from "@/lib/config";

import { BACKEND_ACCEPT_LANGUAGE, backendFetch, backendUrl } from "./backend";
import { readBoundedBody } from "./body-limit";
import { expireLegacyCookie, expireSessionCookie, readSessionToken } from "./cookie";
import { bffError, containsCredential, isSameOrigin } from "./handlers";
import { guardEventStream } from "./sse-guard";

import type { NextRequest } from "next/server";

const NO_STORE = { "Cache-Control": "no-store" };
const SEGMENT = /^[a-zA-Z0-9_@+.-]+$/;
// Chỉ hai header của trình duyệt được chuyển lên BE. KHÔNG có `Idempotency-Key`: BE từ chối nó trên stream (400) —
// stream không được lưu hay phát lại, bấm lại an toàn phải đi lệnh hỏi thường.
const FORWARDED_REQUEST_HEADERS = ["Content-Type", "X-Warehouse-Id"] as const;

const isAllowedPath = (paths: string[]) =>
  paths.every((part) => SEGMENT.test(part) && part !== "." && part !== "..") &&
  ASSISTANT_STREAM.allowedPath.test(paths.join("/"));

/**
 * Gọi BE cho stream. Không dùng thẳng `backendFetch`: nó gắn `AbortSignal.timeout` theo `LONG_RUNNING_ROUTES` (đường
 * dẫn stream không có trong đó → 15 s, cắt giữa câu trả lời) và ghi đè `signal` của người gọi (không huỷ được khi
 * trình duyệt ngắt). Còn lại giữ y như `backendFetch`: `backendUrl`, `Accept-Language: vi`, `no-store`, không theo
 * redirect. Chế độ mock vẫn đi `backendFetch` (mock không có stream → 404 JSON → trình duyệt quay về hỏi thường).
 */
function fetchUpstream(path: string, init: RequestInit, signal: AbortSignal): Promise<Response> {
  if (IS_MOCK) return backendFetch(path, init);
  const headers = new Headers(init.headers);
  headers.set("Accept-Language", BACKEND_ACCEPT_LANGUAGE);
  return fetch(backendUrl(path), {
    ...init,
    headers,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.any([AbortSignal.timeout(LONG_RUNNING_TIMEOUT_MS), signal]),
  });
}

/** Từ chối trước khi stream bắt đầu (JSON 400/404/409/429/503…): đọc hết, quét token, chuyển status + body như proxy. */
async function relayPlain(upstream: Response, token: string): Promise<NextResponse> {
  const headers = new Headers(NO_STORE);
  const contentType = upstream.headers.get("Content-Type");
  if (contentType && !contentType.includes(token)) headers.set("Content-Type", contentType);
  const bytes = [204, 205, 304].includes(upstream.status) ? null : await upstream.arrayBuffer();
  if (bytes) {
    const text = new TextDecoder().decode(bytes);
    let unsafe = text.includes(token);
    try {
      unsafe ||= containsCredential(JSON.parse(text), token);
    } catch {
      /* Body không phải JSON: chỉ kiểm chuỗi nguyên văn. */
    }
    if (unsafe) {
      const failure = bffError(
        upstream.status === 401 ? 401 : 502,
        PROXY_ERROR_CODES.unsafeUpstreamResponse,
      );
      return upstream.status === 401 ? expireSessionCookie(failure) : failure;
    }
  }
  const response = new NextResponse(bytes, { status: upstream.status, headers });
  return upstream.status === 401 ? expireSessionCookie(response) : expireLegacyCookie(response);
}

/**
 * BFF cho câu trả lời dạng SSE của trợ lý (kế hoạch v2 §1b, FE-6). Route riêng, `backendProxyHandler` không đổi.
 * Thứ tự kiểm như proxy: cờ trợ lý → method → CSRF → đường dẫn (chỉ `ASSISTANT_STREAM.allowedPath`) → phiên → body
 * giới hạn → BE. Mọi event đi qua `guardEventStream` (quét token từng event). Backend phải re-check quyền.
 */
export async function assistantStreamHandler(
  request: NextRequest,
  paths: string[],
): Promise<NextResponse> {
  if (!IS_ASSISTANT_UI) return bffError(404, PROXY_ERROR_CODES.invalidBackendPath);
  if (request.method !== "POST") {
    const refused = bffError(405, PROXY_ERROR_CODES.invalidBackendPath);
    refused.headers.set("Allow", "POST");
    return refused;
  }
  if (!isSameOrigin(request)) return bffError(403, AUTH_ERROR_CODES.csrfRejected);
  if (!isAllowedPath(paths)) return bffError(400, PROXY_ERROR_CODES.invalidBackendPath);
  const token = readSessionToken(request);
  if (!token) return expireSessionCookie(bffError(401, AUTH_ERROR_CODES.unauthenticated));
  const read = await readBoundedBody(request, ASSISTANT_STREAM_LIMITS.requestBodyBytes);
  if (!read.ok)
    return read.reason === "too-large"
      ? bffError(413, PROXY_ERROR_CODES.payloadTooLarge)
      : bffError(400, PROXY_ERROR_CODES.malformedRequest);

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("Accept", ASSISTANT_STREAM_HTTP.upstreamAccept);
  headers.set("Authorization", `Bearer ${token}`);
  // Trình duyệt ngắt (request.signal) hoặc stream bị cắt (abort) → huỷ request lên BE.
  const abort = new AbortController();
  const signal = AbortSignal.any([request.signal, abort.signal]);
  let upstream: Response;
  try {
    upstream = await fetchUpstream(
      paths.map(encodeURIComponent).join("/"),
      { method: "POST", headers, body: read.body },
      signal,
    );
  } catch {
    return bffError(502, PROXY_ERROR_CODES.backendUnavailable);
  }
  const contentType = upstream.headers.get("Content-Type")?.toLowerCase() ?? "";
  if (upstream.status !== 200 || !contentType.startsWith(ASSISTANT_STREAM_HTTP.eventStreamType)) {
    try {
      return await relayPlain(upstream, token);
    } catch {
      return bffError(502, PROXY_ERROR_CODES.backendUnavailable);
    }
  }
  const body = guardEventStream(upstream.body, token, () => abort.abort());
  return expireLegacyCookie(
    new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": ASSISTANT_STREAM_HTTP.responseContentType,
        "Cache-Control": ASSISTANT_STREAM_HTTP.responseCacheControl,
        "X-Accel-Buffering": ASSISTANT_STREAM_HTTP.accelBuffering,
      },
    }),
  );
}
