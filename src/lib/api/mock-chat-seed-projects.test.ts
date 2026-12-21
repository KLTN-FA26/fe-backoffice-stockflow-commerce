/**
 * Seed of the project conversations (vòng kiểm 3): the Sales demo account sees the project chat of "Khách hàng demo"
 * with its project, an open request card it may quote, a request waiting to merge into QT-20261120-9001, and the
 * customer's general conversation — read through axios and the screens' api, as the browser does.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { WORK_QUEUE_API } from "@/constants/dashboard";
import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";

import { listConversations, listMessages } from "@/features/chat/api";
import { closeProjectQuoteRequest } from "@/features/design-quote-request/api";
import { getQuote, sendQuote } from "@/features/quote/api";
import { ApiError } from "@/lib/api/error";

import { activateMockAdapter } from "./mock-adapter";
import { CHAT_SEED } from "./mock-chat-seed";
import { PROJECT_CHAT_SEED as P, PROJECT_MERGE_ASK } from "./mock-chat-seed-projects";
import { resetChatMockState } from "./mock-chat-store";
import { seedDemoWalkthrough } from "./mock-demo-walkthrough";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";
import { mockQuotes, resetQuoteMockStore } from "./mock-quote-store";
import {
  MOCK_REQUEST_XANH_BRANCH,
  resetProjectQuoteRequestMock,
} from "./mock-routes-project-quote-requests";

const originalAdapter = api.defaults.adapter;

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
beforeEach(() => {
  resetChatMockState();
  resetQuoteMockStore();
  resetProjectQuoteRequestMock();
  useAuthStore.setState({
    user: {
      userId: "USER-SALE-01",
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
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
  resetQuoteMockStore();
});

describe("project conversation seed", () => {
  it("lists the project and the general conversation of the demo customer in the Sales inbox", async () => {
    const inbox = await listConversations({ scope: "mine", size: 100 });
    const project = inbox.items.find((c) => c.id === P.projectConversation);
    expect(project?.project).toEqual({ id: MOCK_PROJECT_XANH, name: "Ly logo xanh 2026" });
    expect(project?.customerId).toBe(CHAT_SEED.demoCustomer);
    const general = inbox.items.find((c) => c.id === P.generalConversation);
    expect(general?.project ?? null).toBeNull();
    expect(general?.customerId).toBe(CHAT_SEED.demoCustomer);
    const texts = (await listMessages(P.generalConversation)).items;
    expect(texts.map((m) => [m.kind, m.senderType])).toEqual([["TEXT", "CUSTOMER"]]);
  });

  it("offers CONFIRM_REQUEST (HOP-DONG-API §6.9) on the open request card and shows the other one waiting to merge", async () => {
    const messages = (await listMessages(P.projectConversation)).items;
    const open = messages.find((m) => m.id === P.openRequestCard);
    expect(open?.card?.staffActions).toEqual(["CONFIRM_REQUEST"]);
    const merging = messages.find((m) => m.id === P.mergeRequestCard);
    expect(merging?.card?.payload?.merge).toMatchObject({
      state: "PENDING",
      quoteNumber: "QT-20261120-9001",
    });
  });

  it("the walkthrough seeds the pending merge ask on QT-20261120-9001 and the request list shows it", async () => {
    seedDemoWalkthrough();
    const quote = await getQuote(PROJECT_MERGE_ASK.quoteId);
    expect(quote.pendingMergeAsks.map((a) => [a.requestId, a.lines[0]?.cartons])).toEqual([
      [MOCK_REQUEST_XANH_BRANCH, 20],
    ]);
    const { data } = await api.get<{ items: { id: string; merge: unknown }[] }>(
      WORK_QUEUE_API.projectQuoteRequests,
      { params: { projectId: MOCK_PROJECT_XANH } },
    );
    const row = data.items.find((r) => r.id === MOCK_REQUEST_XANH_BRANCH);
    expect(row?.merge).toMatchObject({ state: "PENDING", quoteNumber: "QT-20261120-9001" });
  });

  it("pricing round 2 items 7, 12: a request waiting to merge is not quoted, not closed, and holds its quote's send", async () => {
    const messages = (await listMessages(P.projectConversation)).items;
    expect(messages.find((m) => m.id === P.mergeRequestCard)?.card?.staffActions).toEqual([]);
    seedDemoWalkthrough();
    const refusal = async (promise: Promise<unknown>) => {
      try {
        await promise;
      } catch (error: unknown) {
        if (error instanceof ApiError) return error;
        throw error;
      }
      throw new Error("Expected request to fail");
    };
    const closing = await refusal(
      closeProjectQuoteRequest(MOCK_REQUEST_XANH_BRANCH, "Khách đổi ý"),
    );
    expect([closing.status, closing.code]).toEqual([409, "QUOTE_REQUEST_MERGE_PENDING"]);
    // Back to a draft (Sales revising it): the ask still waits, so the send is refused for it, not for the status.
    const stored = mockQuotes().find((q) => q.id === PROJECT_MERGE_ASK.quoteId);
    if (!stored) throw new Error("seeded quote");
    stored.status = "DRAFT";
    const quote = await getQuote(PROJECT_MERGE_ASK.quoteId);
    const sending = await refusal(sendQuote({ id: quote.id, version: quote.version }));
    expect([sending.status, sending.code]).toEqual([409, "QUOTE_MERGE_ASK_PENDING"]);
    expect(sending.details?.pendingMergeAsks).toBe(1);
  });
});
