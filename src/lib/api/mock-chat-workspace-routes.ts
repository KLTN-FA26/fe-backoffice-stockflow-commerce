/**
 * Mock routes of the chat workspace (CHAT-HOP-DONG §3.3; only USE_MOCK=true): scope counts (D12.7), the log (D12.2),
 * supervisors (D6) and consultees (D4), merge (D7), snooze (D8), Sales reopen (D9) and document candidates (D12.6).
 */

import { ROLE_CODE_LABELS } from "@/constants/labels-identity";

import { registerMockRoute } from "./mock-adapter";
import { toBackendRoles } from "./mock-backend-roles";
import {
  chatError,
  findConversation,
  guard,
  isError,
  READ,
  REFUSAL,
  UPDATE,
} from "./mock-chat-http";
import {
  attachContextRow,
  chatPeople,
  chatState,
  conversationView,
  isEndedStatus,
  isOverdue,
  messagesOf,
  postMessage,
} from "./mock-chat-store";
import {
  clearSnooze,
  consulteesNow,
  isSupervisor,
  logEvent,
  mentionedFor,
  moveStatus,
  openRequestsOf,
  SNOOZABLE,
  SNOOZE_MAX_MS,
  SNOOZE_MIN_MS,
  snoozedNow,
  steers,
  supervisorsNow,
} from "./mock-chat-workspace-store";
import { bodyOf, ok, queryOf, text } from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";
import type { MockConversation } from "./mock-chat-seed";
import type { ChatCaller } from "./mock-chat-store";
import type { MockResponseShape } from "./mock-route-utils";

const CONV = "/chat/conversations/:id";
const DOCUMENT_KINDS = [
  "ORDER",
  "QUOTE",
  "CONTRACT",
  "PRODUCTION_ORDER",
  "DESIGN",
  "DESIGN_PROJECT",
  "CUSTOMER_SKU",
  "PRODUCT",
  "EINVOICE",
];

async function detail(c: MockConversation, caller: ChatCaller, status = 200) {
  return ok(conversationView(c, caller, await chatPeople(), true), status);
}

async function conversationOf(config: AxiosRequestConfig, permission: string) {
  const req = await guard(config, permission, ["id"]);
  if (isError(req)) return req;
  const c = findConversation(req.params.id ?? "");
  return c ? { caller: req.caller, c } : chatError("CHAT_CONVERSATION_NOT_FOUND");
}

const isFound = (
  value: MockResponseShape | { caller: ChatCaller; c: MockConversation },
): value is { caller: ChatCaller; c: MockConversation } => "c" in value;

/* ── Counts, log, people ─────────────────────────────────────────────────────────────────── */

async function counts(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, READ);
  if (isError(req)) return req;
  const me = req.caller.id;
  const now = Date.now();
  const open = chatState().conversations.filter((c) => !isEndedStatus(c.status));
  const snoozedByMe = (c: MockConversation) => c.snoozedBy === me && snoozedNow(c, now);
  const mine = open.filter((c) => c.assignedAgentId === me && !snoozedByMe(c));
  return ok({
    mine: mine.length,
    mineWaitingOnSales: mine.filter((c) => !!c.awaitingReplySince).length,
    queue: open.filter((c) => c.assignedAgentId === null && !snoozedByMe(c)).length,
    overdue: open.filter((c) => isOverdue(c, now) && !snoozedByMe(c)).length,
    mentions: open.filter((c) => mentionedFor(c, me) && !snoozedByMe(c)).length,
    snoozed: open.filter(snoozedByMe).length,
    escalatedToMe: open.filter((c) => c.status === "ESCALATED" && c.escalatedToId === me).length,
    internalRequestsAssigned: chatState().internalRequests.filter(
      (r) => r.assigneeId === me && r.status === "OPEN",
    ).length,
  });
}

async function events(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const found = await conversationOf(config, READ);
  if (!isFound(found)) return found;
  const people = await chatPeople();
  const name = (id: string | null) => (id ? (people.get(id)?.name ?? null) : null);
  return ok(
    chatState()
      .events.filter((e) => e.conversationId === found.c.id)
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
      .map((e) => ({
        id: e.id,
        type: e.type,
        actorType: e.actorType,
        actorId: e.actorId,
        actorName: name(e.actorId),
        at: e.at,
        from: e.from,
        to: e.to,
        contextId: e.contextId,
        messageId: null,
        targetUserId: e.targetUserId,
        targetName: name(e.targetUserId),
        note: e.note,
        detail: e.detail,
      })),
  );
}

async function supervisors(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, READ);
  if (isError(req)) return req;
  // No STOMP in the mock: only the caller counts as online
  return ok(
    (await supervisorsNow()).map((p) => ({
      userId: p.id,
      name: p.name,
      online: p.id === req.caller.id,
    })),
  );
}

const timeOf = (value: string | null) => (value ? Date.parse(value) : 0);

const plain = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();

async function consultees(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, READ);
  if (isError(req)) return req;
  const query = queryOf(config);
  const needle = plain(query.get("q") ?? "");
  const asked = Number(query.get("limit"));
  const limit = Number.isInteger(asked) && asked > 0 ? Math.min(asked, 50) : 20;
  const rows = (await consulteesNow())
    .filter((p) => p.id !== req.caller.id)
    .map((p) => ({
      // BE `ChatStaffView`: `id`, as `GET /chat/staff`
      id: p.id,
      name: p.name,
      // The roles' BE codes and Vietnamese names (display only; who is asked is decided by the permission)
      roles: toBackendRoles(p.roles).map((code) => ({
        code,
        name: ROLE_CODE_LABELS[code] ?? code,
      })),
    }))
    .filter((p) => plain(`${p.name} ${p.roles.map((r) => r.name).join(" ")}`).includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"))
    .slice(0, limit);
  return ok(rows);
}

/* ── Merge (D7) ──────────────────────────────────────────────────────────────────────────── */

/** Why `source` cannot merge into `target` for this caller; `null` = it can. */
function mergeRefusal(source: MockConversation, target: MockConversation, caller: ChatCaller) {
  if (source.id === target.id) return REFUSAL.mergeSelf;
  if (source.customerId !== target.customerId) return REFUSAL.mergeOtherCustomer;
  if (source.mergedIntoId || target.mergedIntoId) return REFUSAL.mergeAlreadyMerged;
  if (isEndedStatus(source.status) || isEndedStatus(target.status)) return REFUSAL.mergeEnded;
  const both =
    isSupervisor(caller) ||
    (source.assignedAgentId === caller.id && target.assignedAgentId === caller.id);
  return both ? null : REFUSAL.mergeNotInCharge;
}

async function mergeCandidates(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const found = await conversationOf(config, READ);
  if (!isFound(found)) return found;
  const people = await chatPeople();
  return ok(
    chatState()
      .conversations.filter((t) => mergeRefusal(found.c, t, found.caller) === null)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
      .map((t) => conversationView(t, found.caller, people, false)),
  );
}

const systemLine = (c: MockConversation, body: string, now: number) =>
  postMessage(
    c,
    {
      kind: "TEXT",
      visibility: "CUSTOMER",
      senderType: "SYSTEM",
      senderId: null,
      body,
      clientMessageId: null,
      contextId: null,
      card: null,
      attachments: [],
      mentions: [],
    },
    now,
  );

const earliest = (a: string | null | undefined, b: string | null | undefined) =>
  !a ? (b ?? null) : !b ? a : Date.parse(a) <= Date.parse(b) ? a : b;

/** D7 steps 2–11 in one go; answers the TARGET's detail. */
async function merge(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const found = await conversationOf(config, UPDATE);
  if (!isFound(found)) return found;
  const { c: source, caller } = found;
  const target = findConversation(text(bodyOf(config).targetId));
  if (!target) return chatError("CHAT_CONVERSATION_NOT_FOUND");
  const refused = mergeRefusal(source, target, caller);
  if (refused) return chatError("CHAT_MERGE_NOT_ALLOWED", refused);
  const now = Date.now();
  const state = chatState();
  systemLine(source, `Cuộc trò chuyện này đã được gộp vào «${target.subject}»`, now);
  const contexts = state.contexts.filter((x) => x.conversationId === source.id);
  for (const x of contexts) attachContextRow(target, x.kind, x.refId, now);
  const cards = messagesOf(source.id).filter((m) => m.card?.state === "OPEN");
  for (const m of cards) {
    if (!m.card) continue;
    // D7 step 4: the open card is posted again in the target; the source's copy points at it
    const moved = postMessage(
      target,
      {
        kind: m.kind,
        visibility: m.visibility,
        senderType: m.senderType,
        senderId: m.senderId,
        body: m.body,
        clientMessageId: null,
        contextId: null,
        card: { ...m.card },
        attachments: [],
        mentions: [],
      },
      now,
    );
    m.card = { ...m.card, state: "SUPERSEDED", payload: { ...m.card.payload, movedTo: moved.id } };
  }
  const requests = openRequestsOf(source.id);
  for (const r of requests) r.conversationId = target.id;
  target.awaitingReplySince = earliest(source.awaitingReplySince, target.awaitingReplySince);
  target.resolutionDueAt = earliest(source.resolutionDueAt, target.resolutionDueAt);
  if (source.awaitingReplySince && target.status === "WAITING_ON_CUSTOMER")
    moveStatus(target, "ACTIVE", caller.id, now);
  clearSnooze(source, caller.id, now);
  clearSnooze(target, caller.id, now);
  const at = new Date(now).toISOString();
  for (const marker of state.markers.filter((m) => m.conversationId === source.id))
    marker.seq = Math.max(marker.seq, source.lastMessageSeq);
  Object.assign(source, {
    mergedIntoId: target.id,
    mergedAt: at,
    mergedBy: caller.id,
    awaitingReplySince: null,
    resolvedAt: source.resolvedAt ?? at,
  });
  moveStatus(source, "CLOSED", caller.id, now);
  systemLine(target, `Đã gộp cuộc trò chuyện «${source.subject}» vào đây`, now);
  const tally = { cards: cards.length, contexts: contexts.length, requests: requests.length };
  logEvent(
    source,
    "MERGED",
    caller.id,
    { detail: { into: target.id, by: caller.id, ...tally } },
    now,
  );
  logEvent(
    target,
    "MERGED",
    caller.id,
    { detail: { from: source.id, by: caller.id, ...tally } },
    now,
  );
  return detail(target, caller);
}

/* ── Snooze (D8), reopen (D9) ────────────────────────────────────────────────────────────── */

async function snooze(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const found = await conversationOf(config, UPDATE);
  if (!isFound(found)) return found;
  const { c, caller } = found;
  if (c.assignedAgentId !== caller.id || !SNOOZABLE.includes(c.status) || c.mergedIntoId)
    return chatError("CHAT_SNOOZE_NOT_ALLOWED");
  const until = Date.parse(text(bodyOf(config).until));
  const now = Date.now();
  if (!Number.isFinite(until) || until < now + SNOOZE_MIN_MS || until > now + SNOOZE_MAX_MS)
    return chatError("VALIDATION_FAILED", REFUSAL.snoozeWindow);
  c.snoozedUntil = new Date(until).toISOString();
  c.snoozedBy = caller.id;
  logEvent(c, "SNOOZED", caller.id, { detail: { until: c.snoozedUntil } }, now);
  return detail(c, caller);
}

async function unsnooze(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const found = await conversationOf(config, UPDATE);
  if (!isFound(found)) return found;
  const { c, caller } = found;
  if (c.snoozedBy !== caller.id || !snoozedNow(c, Date.now()))
    return chatError("CHAT_SNOOZE_NOT_ALLOWED");
  clearSnooze(c, caller.id);
  return detail(c, caller);
}

/**
 * D9 (O7): inside the reopen window RESOLVED / AUTO_CLOSED → REOPENED → ACTIVE (the CSAT card closes, the resolution
 * clock does not restart); past it, or CLOSED, a continuation opened for the caller (201).
 */
async function reopen(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const found = await conversationOf(config, UPDATE);
  if (!isFound(found)) return found;
  const { c, caller } = found;
  if (!isEndedStatus(c.status) || c.mergedIntoId)
    return chatError("CHAT_TRANSITION_NOT_ALLOWED", REFUSAL.notAMove(c.status, "REOPENED"));
  if (!steers(c, caller)) return chatError("CHAT_NOT_ASSIGNEE");
  const now = Date.now();
  const inWindow = !!c.reopenUntil && Date.parse(c.reopenUntil) > now;
  if (c.status !== "CLOSED" && inWindow) {
    moveStatus(c, "REOPENED", caller.id, now);
    moveStatus(c, "ACTIVE", caller.id, now);
    for (const m of messagesOf(c.id))
      if (m.card?.kind === "CSAT_SURVEY" && m.card.state === "OPEN")
        m.card = { ...m.card, state: "CLOSED" };
    return detail(c, caller);
  }
  const next: MockConversation = {
    ...c,
    id: crypto.randomUUID(),
    status: "ASSIGNED",
    assignedAgentId: caller.id,
    general: false,
    continuedFromId: c.id,
    escalationReason: null,
    firstResponseDueAt: null,
    firstRespondedAt: null,
    resolutionDueAt: null,
    resolvedAt: null,
    reopenUntil: null,
    csatScore: null,
    csatComment: null,
    csatSubmittedAt: null,
    awaitingReplySince: null,
    escalatedToId: null,
    escalatedAt: null,
    snoozedUntil: null,
    snoozedBy: null,
    requeuedAt: null,
    createdAt: new Date(now).toISOString(),
    statusChangedAt: new Date(now).toISOString(),
    lastMessageSeq: 0,
    lastMessageAt: null,
  };
  chatState().conversations.push(next);
  for (const x of chatState().contexts.filter((x) => x.conversationId === c.id))
    attachContextRow(next, x.kind, x.refId, now);
  logEvent(next, "CONTINUED", caller.id, { detail: { from: c.id } }, now);
  return detail(next, caller, 201);
}

/* ── Documents to attach (D12.6) ─────────────────────────────────────────────────────────── */

async function documents(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const req = await guard(config, READ, ["customerId"]);
  if (isError(req)) return req;
  const customerId = req.params.customerId ?? "";
  if (!chatState().customers.some((c) => c.id === customerId))
    return chatError("CUSTOMER_NOT_FOUND");
  const query = queryOf(config);
  const kind = query.get("kind");
  if (kind && !DOCUMENT_KINDS.includes(kind)) return chatError("UNSUPPORTED_PARAMETER");
  const needle = plain(query.get("q") ?? "");
  const asked = Number(query.get("limit"));
  const limit = Number.isInteger(asked) && asked > 0 ? Math.min(asked, 50) : 20;
  const rows = chatState()
    .documents.filter((d) => !kind || d.kind === kind)
    // PRODUCT comes from the catalogue; every other kind is the customer's own (16 BR-02)
    .filter((d) => (d.kind === "PRODUCT" ? true : d.customerId === customerId))
    .filter((d) => plain(d.number).includes(needle))
    .sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt))
    .slice(0, limit)
    .map((d) => ({
      kind: d.kind,
      refId: d.id,
      label: d.number,
      status: d.status,
      createdAt: d.createdAt,
    }));
  return ok(rows);
}

export function registerChatWorkspaceRoutes(): void {
  registerMockRoute("GET", "/chat/inbox/counts", counts);
  registerMockRoute("GET", `${CONV}/events`, events);
  registerMockRoute("GET", "/chat/supervisors", supervisors);
  registerMockRoute("GET", "/chat/consultees", consultees);
  registerMockRoute("GET", `${CONV}/merge-candidates`, mergeCandidates);
  registerMockRoute("POST", `${CONV}/merge`, merge);
  registerMockRoute("POST", `${CONV}/snooze`, snooze);
  registerMockRoute("DELETE", `${CONV}/snooze`, unsnooze);
  registerMockRoute("POST", `${CONV}/reopen`, reopen);
  registerMockRoute("GET", "/chat/customers/:customerId/documents", documents);
}
