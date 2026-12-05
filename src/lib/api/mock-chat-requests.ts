/**
 * Mock internal questions (CHAT-HOP-DONG D4, §3.3; only USE_MOCK=true): a conversation's questions to a named
 * colleague, and the consultee's side — who never reads the conversation (16 BR-16), so those routes check
 * `chat-internal-requests:*`, not `chat-conversations:*`.
 */

import { CHAT_INTERNAL_REQUEST_PERMISSIONS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import {
  chatError,
  findConversation,
  guard,
  isError,
  READ,
  REFUSAL,
  UPDATE,
} from "./mock-chat-http";
import { chatPeople, chatState, isEndedStatus, postMessage } from "./mock-chat-store";
import {
  consulteesNow,
  internalRequestsClosed,
  isSupervisor,
  logEvent,
  moveStatus,
  openRequestsOf,
  steers,
} from "./mock-chat-workspace-store";
import { bodyOf, fail, ok, pageOf, queryOf, text } from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";
import type { MockConversation, MockInternalRequest } from "./mock-chat-seed";
import type { ChatCaller } from "./mock-chat-store";
import type { MockResponseShape } from "./mock-route-utils";

const QUESTION_MAX = 2000;
const ANSWER_MAX = 4000;
const CONV = "/chat/conversations/:id";
const REQ = "/chat/internal-requests";
const R = CHAT_INTERNAL_REQUEST_PERMISSIONS;

type People = Map<string, { name: string }>;

/** §3.4 `InternalRequestView`: the question, never the conversation's content. */
export function requestView(r: MockInternalRequest, caller: ChatCaller, people: People) {
  const state = chatState();
  const c = state.conversations.find((x) => x.id === r.conversationId);
  const customer = state.customers.find((x) => x.id === c?.customerId);
  const context = state.contexts.find((x) => x.id === r.contextId);
  const document = context
    ? state.documents.find((d) => d.kind === context.kind && d.id === context.refId)
    : undefined;
  const person = (id: string) => ({ userId: id, name: people.get(id)?.name ?? null });
  const open = r.status === "OPEN";
  return {
    id: r.id,
    conversationId: r.conversationId,
    customerId: c?.customerId ?? "",
    customerCode: customer?.code ?? null,
    customerName: customer?.name ?? null,
    context: context
      ? { kind: context.kind, refId: context.refId, label: document?.number ?? null }
      : null,
    askedBy: person(r.askedBy),
    assignee: person(r.assigneeId),
    question: r.question,
    status: r.status,
    askedAt: r.askedAt,
    answer: r.answer,
    answeredAt: r.answeredAt,
    withdrawnAt: r.withdrawnAt,
    withdrawnReason: r.withdrawnReason,
    canAnswer: open && r.assigneeId === caller.id && caller.can(R.update),
    canWithdraw:
      open && caller.can(UPDATE) && (r.askedBy === caller.id || (!!c && steers(c, caller))),
    canOpenConversation: caller.can(READ),
  };
}

/**
 * D4 ask: the caller steers an open conversation; the person asked holds `chat-internal-requests:UPDATE`, is not the
 * caller and has no open question here yet. Stores the question, posts the staff note "Đã hỏi …", logs it, and — when
 * `wait` — moves the conversation to WAITING_ON_INTERNAL (from ASSIGNED / REOPENED / WAITING_ON_CUSTOMER through ACTIVE).
 */
export async function askInternal(
  c: MockConversation,
  caller: ChatCaller,
  body: Record<string, unknown>,
  wait: boolean,
  now = Date.now(),
): Promise<MockInternalRequest | MockResponseShape> {
  if (isEndedStatus(c.status) || c.mergedIntoId) return chatError("CHAT_CONVERSATION_ENDED");
  if (!steers(c, caller)) return chatError("CHAT_NOT_ASSIGNEE");
  const assigneeId = text(body.assigneeId);
  const consultee = (await consulteesNow()).find((p) => p.id === assigneeId);
  if (!consultee || assigneeId === caller.id) return chatError("CHAT_CONSULTEE_NOT_AVAILABLE");
  const question = text(body.question);
  if (!question || question.length > QUESTION_MAX)
    return chatError("VALIDATION_FAILED", REFUSAL.questionLength);
  const contextId = text(body.contextId);
  if (
    contextId &&
    !chatState().contexts.some((x) => x.id === contextId && x.conversationId === c.id)
  )
    return chatError("CHAT_CONTEXT_NOT_FOUND");
  if (openRequestsOf(c.id).some((r) => r.assigneeId === assigneeId))
    // BE (feat/chat-overhaul): a duplicate open question is 400 VALIDATION_FAILED `refusal.chat.alreadyAsked`
    return fail(400, "VALIDATION_FAILED", REFUSAL.alreadyAsked);
  const at = new Date(now).toISOString();
  const request: MockInternalRequest = {
    id: crypto.randomUUID(),
    conversationId: c.id,
    askedBy: caller.id,
    assigneeId,
    contextId: contextId || null,
    question,
    status: "OPEN",
    askedAt: at,
    answer: null,
    answeredAt: null,
    withdrawnBy: null,
    withdrawnAt: null,
    withdrawnReason: null,
  };
  chatState().internalRequests.push(request);
  postMessage(
    c,
    {
      kind: "INTERNAL_NOTE",
      visibility: "STAFF",
      senderType: "AGENT",
      senderId: caller.id,
      body: `Đã hỏi ${consultee.name}: ${question}`,
      clientMessageId: null,
      contextId: request.contextId,
      card: null,
      attachments: [],
      mentions: [],
    },
    now,
  );
  logEvent(c, "INTERNAL_REQUEST_OPENED", caller.id, { targetUserId: assigneeId }, now);
  if (wait && ["ASSIGNED", "REOPENED", "WAITING_ON_CUSTOMER", "ACTIVE"].includes(c.status)) {
    moveStatus(c, "ACTIVE", caller.id, now);
    moveStatus(c, "WAITING_ON_INTERNAL", caller.id, now);
  }
  return request;
}

const isRequest = (value: MockInternalRequest | MockResponseShape): value is MockInternalRequest =>
  "question" in value;

async function conversationRequests(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, READ, ["id"]);
  if (isError(req)) return req;
  const c = findConversation(req.params.id ?? "");
  if (!c) return chatError("CHAT_CONVERSATION_NOT_FOUND");
  const people = await chatPeople();
  return ok(
    chatState()
      .internalRequests.filter((r) => r.conversationId === c.id)
      .sort((a, b) => Date.parse(b.askedAt) - Date.parse(a.askedAt))
      .map((r) => requestView(r, req.caller, people)),
  );
}

async function ask(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, UPDATE, ["id"]);
  if (isError(req)) return req;
  const c = findConversation(req.params.id ?? "");
  if (!c) return chatError("CHAT_CONVERSATION_NOT_FOUND");
  const body = bodyOf(config);
  const asked = await askInternal(c, req.caller, body, body.wait !== false);
  if (!isRequest(asked)) return asked;
  return ok(requestView(asked, req.caller, await chatPeople()), 201);
}

/** D4 withdraw: the asker, the agent in charge or a supervisor; the person asked is told. */
async function withdraw(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, UPDATE, ["id", "rid"]);
  if (isError(req)) return req;
  const c = findConversation(req.params.id ?? "");
  const r = chatState().internalRequests.find(
    (x) => x.id === req.params.rid && x.conversationId === req.params.id,
  );
  if (!c || !r) return chatError("CHAT_INTERNAL_REQUEST_NOT_FOUND");
  if (r.status !== "OPEN") return chatError("CHAT_INTERNAL_REQUEST_CLOSED");
  if (r.askedBy !== req.caller.id && !steers(c, req.caller)) return chatError("CHAT_NOT_ASSIGNEE");
  const now = Date.now();
  Object.assign(r, {
    status: "WITHDRAWN",
    withdrawnBy: req.caller.id,
    withdrawnAt: new Date(now).toISOString(),
    withdrawnReason: "BY_STAFF",
  });
  logEvent(c, "INTERNAL_REQUEST_WITHDRAWN", req.caller.id, { targetUserId: r.assigneeId }, now);
  internalRequestsClosed(c, now);
  return ok(requestView(r, req.caller, await chatPeople()));
}

/** The person asked, the asker, or a supervisor sees a question; anyone else gets 404 like an unknown id. */
const visibleTo = (r: MockInternalRequest, caller: ChatCaller) =>
  r.assigneeId === caller.id || r.askedBy === caller.id || isSupervisor(caller);

async function mine(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, R.read);
  if (isError(req)) return req;
  const query = queryOf(config);
  const side = query.get("side") ?? "ASSIGNED";
  const changedAt = (r: MockInternalRequest) =>
    Date.parse(r.withdrawnAt ?? r.answeredAt ?? r.askedAt);
  const status = query.get("status");
  if (!["ASSIGNED", "ASKED", "ALL"].includes(side)) return chatError("UNSUPPORTED_PARAMETER");
  if (status && !["OPEN", "ANSWERED", "WITHDRAWN"].includes(status))
    return chatError("UNSUPPORTED_PARAMETER");
  const rows = chatState()
    .internalRequests.filter((r) =>
      side === "ASSIGNED"
        ? r.assigneeId === req.caller.id
        : side === "ASKED"
          ? r.askedBy === req.caller.id
          : r.assigneeId === req.caller.id || r.askedBy === req.caller.id,
    )
    .filter((r) => !status || r.status === status)
    // The question changed last first, as the back end orders it (SORT-COL-0303)
    .sort((a, b) => changedAt(b) - changedAt(a));
  const page = Math.max(0, Math.trunc(Number(query.get("page") ?? 0)) || 0);
  const size = Math.min(100, Math.max(1, Math.trunc(Number(query.get("size") ?? 20)) || 20));
  const people = await chatPeople();
  const slice = pageOf(rows, page, size);
  return ok({ ...slice, items: slice.items.map((r) => requestView(r, req.caller, people)) });
}

async function one(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, R.read, ["rid"]);
  if (isError(req)) return req;
  const r = chatState().internalRequests.find((x) => x.id === req.params.rid);
  if (!r || !visibleTo(r, req.caller)) return chatError("CHAT_INTERNAL_REQUEST_NOT_FOUND");
  return ok(requestView(r, req.caller, await chatPeople()));
}

/**
 * The person asked answers (1–4000): stored, posted as an internal note authored by them, logged; WAITING_ON_INTERNAL
 * → ACTIVE when no other question is open (D4).
 */
async function answer(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, R.update, ["rid"]);
  if (isError(req)) return req;
  const r = chatState().internalRequests.find((x) => x.id === req.params.rid);
  if (!r || !visibleTo(r, req.caller)) return chatError("CHAT_INTERNAL_REQUEST_NOT_FOUND");
  if (r.status !== "OPEN") return chatError("CHAT_INTERNAL_REQUEST_CLOSED");
  if (r.assigneeId !== req.caller.id) return chatError("CHAT_NOT_ASSIGNEE", REFUSAL.notAskedOfYou);
  const said = text(bodyOf(config).text);
  if (!said || said.length > ANSWER_MAX)
    return chatError("VALIDATION_FAILED", REFUSAL.answerLength);
  const c = findConversation(r.conversationId);
  if (!c) return chatError("CHAT_INTERNAL_REQUEST_NOT_FOUND");
  const people = await chatPeople();
  const now = Date.now();
  Object.assign(r, { status: "ANSWERED", answer: said, answeredAt: new Date(now).toISOString() });
  postMessage(
    c,
    {
      kind: "INTERNAL_NOTE",
      visibility: "STAFF",
      senderType: "AGENT",
      senderId: req.caller.id,
      body: `Trả lời ${people.get(r.askedBy)?.name ?? ""}: ${said}`,
      clientMessageId: null,
      contextId: r.contextId,
      card: null,
      attachments: [],
      mentions: [],
    },
    now,
  );
  logEvent(c, "INTERNAL_REQUEST_ANSWERED", req.caller.id, { targetUserId: r.askedBy }, now);
  internalRequestsClosed(c, now);
  return ok(requestView(r, req.caller, people));
}

export function registerChatRequestRoutes(): void {
  registerMockRoute("GET", `${CONV}/internal-requests`, conversationRequests);
  registerMockRoute("POST", `${CONV}/internal-requests`, ask);
  registerMockRoute("POST", `${CONV}/internal-requests/:rid/withdrawal`, withdraw);
  registerMockRoute("GET", REQ, mine);
  registerMockRoute("GET", `${REQ}/:rid`, one);
  registerMockRoute("POST", `${REQ}/:rid/answer`, answer);
}
