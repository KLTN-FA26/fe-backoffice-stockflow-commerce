/**
 * Internal questions — the person asked (CHAT-HOP-DONG D4, §3.3). A consultee reads the question, never the
 * conversation (16 BR-16): these calls need `chat-internal-requests:*`, not `chat-conversations:READ`.
 */

import { api } from "@/lib/api/client";

import { internalRequestPageSchema, internalRequestSchema } from "./schemas";

import type {
  ChatInternalRequestSide,
  ChatInternalRequestStatus,
} from "@/constants/labels-chat-actions";

const REQUESTS = "/chat/internal-requests";

export interface InternalRequestParams {
  side: ChatInternalRequestSide;
  status?: ChatInternalRequestStatus;
  page: number;
  size: number;
}

export async function listInternalRequests(params: InternalRequestParams, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(REQUESTS, {
    params: {
      side: params.side,
      ...(params.status ? { status: params.status } : {}),
      page: Math.max(0, params.page),
      size: params.size,
    },
    signal,
  });
  return internalRequestPageSchema.parse(data);
}

/** Only the person asked, the asker or a supervisor; else 404 `CHAT_INTERNAL_REQUEST_NOT_FOUND`. */
export async function getInternalRequest(id: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(`${REQUESTS}/${encodeURIComponent(id)}`, { signal });
  return internalRequestSchema.parse(data);
}

/** The person asked answers (1–4000); the answer becomes an internal note of the conversation. */
export async function answerInternalRequest(input: { id: string; text: string }) {
  const { data } = await api.post<unknown>(`${REQUESTS}/${encodeURIComponent(input.id)}/answer`, {
    text: input.text,
  });
  return internalRequestSchema.parse(data);
}
