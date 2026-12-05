/**
 * Mock of the chat workspace (CHAT-HOP-DONG §3.3, §4.4) through axios and the real `features/chat/api*.ts`, so every
 * answer also parses with the client's zod schemas: scope counts, sort, snooze, mentions, internal questions, merge,
 * reopen, documents, the log and the customer pane.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { changeStatus, getConversation, listConversations, markRead } from "@/features/chat/api";
import { chatConversationPageSchema } from "@/features/chat/schemas";
import {
  answerInternalRequest,
  getInternalRequest,
  listInternalRequests,
} from "@/features/chat/api-requests";
import {
  askInternal,
  getCustomerOverview,
  getInboxCounts,
  listConsultees,
  listDocuments,
  listEvents,
  listSupervisors,
  reopenConversation,
  snoozeConversation,
  unsnoozeConversation,
  withdrawInternal,
} from "@/features/chat/api-workspace";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import { activateMockAdapter } from "./mock-adapter";
import { mockActorId } from "./mock-display-names";
import { WORKSPACE_ACTORS, WORKSPACE_SEED } from "./mock-chat-seed-workspace";
import { chatState, resetChatMockState } from "./mock-chat-store";

import type { ChatConversation } from "@/features/chat/types";

/** The merge endpoints stay on the BE (and in the mock) though the screen no longer offers merging (`canMerge` false). */
const conversationPath = (id: string) => `/chat/conversations/${encodeURIComponent(id)}`;
const listMergeCandidates = async (id: string) =>
  (await api.get<ChatConversation[]>(`${conversationPath(id)}/merge-candidates`)).data;
const mergeConversation = async (input: { id: string; targetId: string }) =>
  (
    await api.post<ChatConversation>(`${conversationPath(input.id)}/merge`, {
      targetId: input.targetId,
    })
  ).data;

const W = WORKSPACE_SEED;
const A = WORKSPACE_ACTORS;
const originalAdapter = api.defaults.adapter;

function actAs(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      fullName: "T",
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
  });
}

async function refusal(promise: Promise<unknown>): Promise<[number, string, string]> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return [error.status, error.code, error.message];
    throw error;
  }
  throw new Error("Expected request to fail");
}
const codeOf = async (promise: Promise<unknown>) => (await refusal(promise)).slice(0, 2);
const ids = (page: { items: { id: string }[] }) => page.items.map((c) => c.id);
const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

// The mock routes load on the first request (several seconds cold on a slow machine): warm them here, not in a test
beforeAll(async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
  actAs("USER-SALE-01");
  await listConversations({ scope: "mine", size: 1 });
}, 30_000);
beforeEach(() => {
  resetChatMockState();
  actAs("USER-SALE-01");
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("seed — every status of D1, the D12.1 fields", () => {
  it("covers the eleven statuses; rows say who is waited on", async () => {
    actAs("USER-ADMIN-01");
    const statuses = new Set(chatState().conversations.map((c) => c.status));
    expect(statuses.size).toBe(11);
    const internal = await getConversation(W.cantinInternal);
    expect([
      internal.waitingOn,
      internal.waitingFor?.userId,
      internal.openInternalRequests,
    ]).toEqual(["INTERNAL", A.accountant, 1]);
    expect((await getConversation(W.capheNew)).waitingOn).toBe("SALES_CLAIM");
    expect((await getConversation(W.nuocepRedelivery)).waitingOn).toBe("CUSTOMER");
    expect((await getConversation(W.minhphatResolved)).waitingOn).toBe("NONE");
    expect((await getConversation(W.cantinInternal)).customerCode).toBe("KH-0101");
  });

  it("the inbox's customer rows have something to open: customers with several conversations, some in a project", async () => {
    const rows = (await listConversations({ scope: "mine", size: 100 })).items;
    const perCustomer = new Map<string, number>();
    for (const row of rows)
      perCustomer.set(row.customerId, (perCustomer.get(row.customerId) ?? 0) + 1);
    expect([...perCustomer.values()].filter((count) => count > 1).length).toBeGreaterThanOrEqual(3);
    const projects = rows.filter((row) => row.project?.name).map((row) => row.customerId);
    expect(projects).toEqual(expect.arrayContaining([W.xoiGa, W.caPhe]));
    expect((await getConversation(W.capheAssigned)).project?.name).toBe("Ly 16oz chi nhánh mới");
  });

  it("D6.3 viewer flags: the agent answers; a supervisor takes over, or answers an escalation aimed at them", async () => {
    const mine = await getConversation(W.cantinProgress);
    expect([mine.canReply, mine.canSnooze, mine.canTakeOver]).toEqual([true, true, false]);
    expect(mine.mergedFrom?.map((m) => m.id)).toEqual([W.cantinMerged]);
    actAs("USER-ADMIN-01");
    const supervised = await getConversation(W.cantinProgress);
    expect([supervised.canReply, supervised.canTakeOver]).toEqual([false, true]);
    expect((await getConversation(W.xoigaEscalated)).canReply).toBe(true);
    const merged = await getConversation(W.cantinMerged);
    expect([merged.status, merged.mergedIntoId, merged.canReply, merged.nextStatuses]).toEqual([
      "CLOSED",
      W.cantinProgress,
      false,
      [],
    ]);
  });
});

describe("D12.7 counts, D12.1 sort, D8 snooze scope, D12.5 mentions", () => {
  it("counts per caller", async () => {
    const sale = await getInboxCounts();
    const open = chatState().conversations.filter(
      (c) =>
        c.assignedAgentId === A.sale1 &&
        !["RESOLVED", "AUTO_CLOSED", "CLOSED"].includes(c.status) &&
        c.id !== W.nuocepSnoozed,
    );
    expect(sale.mine).toBe(open.length);
    expect([sale.snoozed, sale.mentions, sale.queue]).toEqual([1, 1, 2]);
    actAs("USER-ADMIN-01");
    expect((await getInboxCounts()).escalatedToMe).toBe(1);
    actAs("USER-ACC-01");
    expect(await codeOf(getInboxCounts())).toEqual([403, "FORBIDDEN"]);
  });

  it("the backend still supports WAITING_LONGEST independently of the frontend's recent-message ordering", async () => {
    const { data } = await api.get<unknown>("/chat/conversations", {
      params: new URLSearchParams({ mine: "true", sort: "WAITING_LONGEST", size: "100" }),
    });
    const page = chatConversationPageSchema.parse(data);
    const since = page.items.map((c) => c.awaitingReplySince ?? null);
    const waiting = since.filter((s): s is string => s !== null);
    expect(waiting).toEqual([...waiting].sort());
    expect(since.slice(0, waiting.length).every((s) => s !== null)).toBe(true);
    expect(page.items[0]?.id).toBe(W.trachanhCancel);
  });

  it("the frontend requests recent activity and keeps messages newest first", async () => {
    const page = await listConversations({ scope: "mine", size: 100 });
    const activity = page.items
      .filter((row) => !row.priority)
      .map((row) => Date.parse(row.lastMessageAt ?? row.createdAt));
    expect(activity).toEqual([...activity].sort((a, b) => b - a));
  });

  it("the caller's snoozed one leaves 'Của tôi' for 'Đã hẹn' until un-snoozed", async () => {
    expect(ids(await listConversations({ scope: "mine", size: 100 }))).not.toContain(
      W.nuocepSnoozed,
    );
    expect(ids(await listConversations({ scope: "snoozed", size: 100 }))).toEqual([
      W.nuocepSnoozed,
    ]);
    const back = await unsnoozeConversation({ id: W.nuocepSnoozed });
    expect([back.snoozedUntil ?? null, back.snoozedByMe]).toEqual([null, false]);
    expect(ids(await listConversations({ scope: "mine", size: 100 }))).toContain(W.nuocepSnoozed);
    expect(await codeOf(unsnoozeConversation({ id: W.nuocepSnoozed }))).toEqual([
      409,
      "CHAT_SNOOZE_NOT_ALLOWED",
    ]);
  });

  it("D8 window 5 min – 30 days, the assigned agent only", async () => {
    expect(await codeOf(snoozeConversation({ id: W.xoigaQuote, until: inHours(0.01) }))).toEqual([
      400,
      "VALIDATION_FAILED",
    ]);
    expect(await codeOf(snoozeConversation({ id: W.xoigaQuote, until: inHours(24 * 31) }))).toEqual(
      [400, "VALIDATION_FAILED"],
    );
    const snoozed = await snoozeConversation({ id: W.xoigaQuote, until: inHours(1) });
    expect(snoozed.snoozedByMe).toBe(true);
    actAs("USER-ADMIN-01");
    expect(await codeOf(snoozeConversation({ id: W.cantinProgress, until: inHours(1) }))).toEqual([
      409,
      "CHAT_SNOOZE_NOT_ALLOWED",
    ]);
  });

  it("'Được nhắc': a note mentioning me after my read marker; reading it clears it", async () => {
    expect(ids(await listConversations({ scope: "mentions" }))).toEqual([W.trachanhCancel]);
    await markRead({ id: W.trachanhCancel });
    expect((await listConversations({ scope: "mentions" })).totalElements).toBe(0);
  });
});

describe("D4 internal questions", () => {
  it("ask → WAITING_ON_INTERNAL → the person asked answers → ACTIVE, with notes and log", async () => {
    const asked = await askInternal({
      id: W.xoigaQuote,
      assigneeId: A.admin,
      question: "Phí ship về Thủ Đức tính theo xe 1,5 tấn được không?",
      wait: true,
    });
    expect([asked.status, asked.assignee.userId, asked.canWithdraw]).toEqual([
      "OPEN",
      A.admin,
      true,
    ]);
    const waiting = await getConversation(W.xoigaQuote);
    expect([waiting.status, waiting.waitingOn, waiting.waitingFor?.userId]).toEqual([
      "WAITING_ON_INTERNAL",
      "INTERNAL",
      A.admin,
    ]);
    const [status, code, message] = await refusal(
      askInternal({ id: W.xoigaQuote, assigneeId: A.admin, question: "Lần nữa", wait: true }),
    );
    expect([status, code, message]).toEqual([
      400,
      "VALIDATION_FAILED",
      "Bạn đã hỏi người này và câu hỏi còn chờ trả lời.",
    ]);
    expect(
      await codeOf(
        askInternal({ id: W.xoigaQuote, assigneeId: A.sale1, question: "Tự hỏi", wait: true }),
      ),
    ).toEqual([409, "CHAT_CONSULTEE_NOT_AVAILABLE"]);
    actAs("USER-ADMIN-01");
    const assigned = await listInternalRequests({
      side: "ASSIGNED",
      status: "OPEN",
      page: 0,
      size: 20,
    });
    expect(assigned.items.map((r) => r.id)).toContain(asked.id);
    const answered = await answerInternalRequest({
      id: asked.id,
      text: "Được, xe 1,5 tấn còn chỗ.",
    });
    expect([answered.status, answered.answer]).toEqual(["ANSWERED", "Được, xe 1,5 tấn còn chỗ."]);
    expect((await getConversation(W.xoigaQuote)).status).toBe("ACTIVE");
    const log = await listEvents(W.xoigaQuote);
    expect(log.map((e) => e.type)).toEqual(
      expect.arrayContaining(["INTERNAL_REQUEST_OPENED", "INTERNAL_REQUEST_ANSWERED"]),
    );
    expect(log.map((e) => e.at)).toEqual([...log.map((e) => e.at)].sort());
  });

  it("the accountant reads the question, not the conversation (16 BR-16), and answers it", async () => {
    actAs("USER-ACC-01");
    expect(await codeOf(getConversation(W.cantinInternal))).toEqual([403, "FORBIDDEN"]);
    const request = await getInternalRequest(W.requestToAccountant);
    expect([
      request.canAnswer,
      request.canOpenConversation,
      request.customerCode,
      request.context?.label,
    ]).toEqual([true, false, "KH-0101", "SO-20261030-700085"]);
    await answerInternalRequest({ id: W.requestToAccountant, text: "Thu đợt 2 trước rồi giao." });
    expect(await codeOf(answerInternalRequest({ id: W.requestToAccountant, text: "Lại" }))).toEqual(
      [409, "CHAT_INTERNAL_REQUEST_CLOSED"],
    );
    actAs("USER-SALE-01");
    expect((await getConversation(W.cantinInternal)).status).toBe("ACTIVE");
    actAs("USER-SALE-03");
    expect(await codeOf(getInternalRequest(W.requestToAccountant))).toEqual([
      404,
      "CHAT_INTERNAL_REQUEST_NOT_FOUND",
    ]);
  });

  it("withdraw; WAITING_ON_INTERNAL needs a question (inline accepted)", async () => {
    const asked = await askInternal({
      id: W.xoigaQuote,
      assigneeId: A.accountant,
      question: "Trả chậm?",
      wait: true,
    });
    const withdrawn = await withdrawInternal({ id: W.xoigaQuote, requestId: asked.id });
    expect(withdrawn.status).toBe("WITHDRAWN");
    expect((await getConversation(W.xoigaQuote)).status).toBe("ACTIVE");
    expect(await codeOf(changeStatus({ id: W.xoigaQuote, status: "WAITING_ON_INTERNAL" }))).toEqual(
      [409, "CHAT_INTERNAL_REQUEST_REQUIRED"],
    );
    const inline = await changeStatus({
      id: W.xoigaQuote,
      status: "WAITING_ON_INTERNAL",
      internalRequest: { assigneeId: A.accountant, question: "Duyệt công nợ chưa?" },
    });
    expect([inline.status, inline.openInternalRequests]).toEqual(["WAITING_ON_INTERNAL", 1]);
    const consultees = await listConsultees("");
    expect(consultees.map((c) => c.id)).not.toContain(A.sale1);
    expect(consultees.find((c) => c.id === A.accountant)?.roles).toEqual([
      { code: "ACCOUNTANT", name: "Kế toán" },
    ]);
    // Vòng kiểm 3: the Sales Manager account (BE seed: chat-supervision) supervises too
    expect((await listSupervisors()).map((s) => s.userId).sort()).toEqual(
      [A.admin, mockActorId("USER-SM-01")].sort(),
    );
  });

  it("resolving withdraws the open questions", async () => {
    const resolved = await changeStatus({ id: W.cantinInternal, status: "ACTIVE" });
    expect(resolved.status).toBe("ACTIVE");
    actAs("USER-ADMIN-01");
    await askInternal({
      id: W.cantinProgress,
      assigneeId: A.accountant,
      question: "?",
      wait: false,
    });
    const done = await changeStatus({ id: W.cantinProgress, status: "RESOLVED" });
    expect([done.status, done.openInternalRequests]).toEqual(["RESOLVED", 0]);
  });
});

describe("D7 merge, D9 reopen", () => {
  it("merges into the target (its detail back), the source CLOSED + mergedIntoId, questions moved", async () => {
    expect((await listMergeCandidates(W.cantinInternal)).map((c) => c.id)).toEqual([
      W.cantinProgress,
    ]);
    const target = await mergeConversation({ id: W.cantinInternal, targetId: W.cantinProgress });
    expect(target.id).toBe(W.cantinProgress);
    expect(target.mergedFrom?.map((m) => m.id)).toEqual([W.cantinMerged, W.cantinInternal]);
    expect(target.openInternalRequests).toBe(1);
    const source = await getConversation(W.cantinInternal);
    expect([source.status, source.mergedIntoId]).toEqual(["CLOSED", W.cantinProgress]);
    expect(
      await codeOf(mergeConversation({ id: W.cantinInternal, targetId: W.cantinProgress })),
    ).toEqual([409, "CHAT_MERGE_NOT_ALLOWED"]);
    const [, code, message] = await refusal(
      mergeConversation({ id: W.xoigaQuote, targetId: W.cantinProgress }),
    );
    expect([code, message]).toEqual([
      "CHAT_MERGE_NOT_ALLOWED",
      "Chỉ gộp được hội thoại của cùng một khách.",
    ]);
  });

  it("Sales reopen inside the window; past it (CLOSED) a continuation", async () => {
    const reopened = await reopenConversation({ id: W.minhphatResolved });
    expect([reopened.id, reopened.status]).toEqual([W.minhphatResolved, "ACTIVE"]);
    const continued = await reopenConversation({ id: W.trachanhClosed });
    expect(continued.id).not.toBe(W.trachanhClosed);
    expect([continued.status, continued.assignedAgentId]).toEqual(["ASSIGNED", A.sale1]);
    expect(await codeOf(reopenConversation({ id: W.xoigaQuote }))).toEqual([
      409,
      "CHAT_TRANSITION_NOT_ALLOWED",
    ]);
  });
});

describe("D12.6 documents, D13 customer pane", () => {
  it("documents of all nine kinds (PRODUCT from the catalogue)", async () => {
    const kinds = [
      "ORDER",
      "QUOTE",
      "CONTRACT",
      "PRODUCTION_ORDER",
      "DESIGN",
      "DESIGN_PROJECT",
      "CUSTOMER_SKU",
      "PRODUCT",
      "EINVOICE",
    ] as const;
    for (const kind of kinds) {
      const rows = await listDocuments(W.canTin, { kind, q: "", limit: 20 });
      expect(rows.length, kind).toBeGreaterThan(0);
      expect(rows.every((r) => r.kind === kind)).toBe(true);
    }
    expect(
      (await listDocuments(W.canTin, { kind: "ORDER", q: "700069", limit: 20 })).map(
        (r) => r.label,
      ),
    ).toEqual(["SO-20261120-700069"]);
  });

  it("receivable over every open installment, open orders, tax code and contact", async () => {
    const overview = await getCustomerOverview(W.canTin);
    expect(overview.receivable).toEqual({
      outstanding: 40545036,
      overdue: 24687180,
      currency: "VND",
      openCount: 2,
    });
    expect(overview.openOrders?.map((o) => o.number)).toEqual([
      "SO-20261120-700069",
      "SO-20261030-700085",
    ]);
    expect([overview.code, overview.taxCode, overview.contactName]).toEqual([
      "KH-0101",
      "0318800999",
      "Thạch Thị Tin",
    ]);
  });
});
