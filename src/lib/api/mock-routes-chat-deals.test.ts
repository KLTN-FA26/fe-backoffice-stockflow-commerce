import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import { listMessages, sendNote, sendText } from "@/features/chat/api";
import { getConversationDeals, tagMessageDeal } from "@/features/chat/api-deals";

import { activateMockAdapter } from "./mock-adapter";
import { DEAL_CHAT_SEED as S } from "./mock-chat-deals-seed";
import { resetChatMockState } from "./mock-chat-store";
import { PROJECT_CHAT_SEED } from "./mock-chat-seed-projects";

const originalAdapter = api.defaults.adapter;
beforeAll(async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
  await api.get("/quotes", { params: { page: 0, size: 1 } });
});
beforeEach(() => {
  resetChatMockState();
  useAuthStore.setState({
    user: {
      userId: "USER-SALE-01",
      fullName: "Test",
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
});

const code = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return null;
  } catch (error) {
    return error instanceof ApiError ? error.code : String(error);
  }
};

describe("chat by deal mock routes (chat-deal-api.md)", () => {
  it("§6 the 'Bao bì Tết 2027' thread: three deals (chips), design and untagged counts, the dossier of deal 1", async () => {
    const deals = await getConversationDeals(S.conversation);
    expect(deals.deals.map((d) => d.label)).toEqual([
      "QT-20261118-0012 · SO-20261120-0034",
      "QT-20261126-0019",
      "QT-20261204-0023",
    ]);
    expect(deals.design?.messageCount).toBe(4);
    expect(deals.untagged).toBe(2);
    const [first, second, third] = deals.deals;
    expect(first?.installments).toMatchObject({ paid: 2, total: 3 });
    expect(first?.invoices[0]?.invoiceNumber).toBe(123);
    expect(second?.requests).toHaveLength(1);
    expect(third?.messageCount).toBe(0);
  });

  it("§6 'Ly logo xanh 2026': its real quote and three more → four deals (dropdown)", async () => {
    const deals = await getConversationDeals(PROJECT_CHAT_SEED.projectConversation);
    expect(deals.deals).toHaveLength(4);
    expect(deals.deals.map((d) => d.quote?.number)).toContain("QT-20261120-9001");
  });

  it("§5 the thread read through one deal; an unknown deal is 404", async () => {
    const page = await listMessages(S.conversation, undefined, undefined, S.deal2Quote);
    expect(page.items.every((m) => m.deal?.key === S.deal2Quote)).toBe(true);
    expect(page.items.map((m) => m.seq).sort((a, b) => a - b)).toEqual([8, 9, 13, 14]);
    const quoted = page.items.find((m) => m.seq === 13);
    expect(quoted?.replyTo).toMatchObject({
      seq: 9,
      cardKind: "QUOTE",
      cardNumber: "QT-20261126-0019",
    });
    expect(await code(listMessages(S.conversation, undefined, undefined, "nope"))).toBe(
      "CHAT_DEAL_NOT_FOUND",
    );
  });

  it("§3 a reply takes the quoted message's deal over `deal`; `deal` alone tags; another project's deal is 404", async () => {
    const reply = await sendText({
      id: S.conversation,
      text: "Dạ",
      clientMessageId: "c-1",
      replyToId: "c4a7d000-0000-4000-8000-000000000116",
      deal: S.deal2Quote,
    });
    expect(reply.deal?.key).toBe(S.deal1Quote);
    expect(reply.replyTo?.seq).toBe(16);
    const tagged = await sendText({
      id: S.conversation,
      text: "Báo lại",
      clientMessageId: "c-2",
      deal: S.deal3Quote,
    });
    expect(tagged.deal?.label).toBe("QT-20261204-0023");
    expect(
      await code(
        sendText({
          id: PROJECT_CHAT_SEED.projectConversation,
          text: "x",
          clientMessageId: "c-3",
          deal: S.deal1Quote,
        }),
      ),
    ).toBe("CHAT_DEAL_NOT_FOUND");
  });

  it("§3 a message the customer sees never quotes a note; a note may", async () => {
    const note = "c4a7d000-0000-4000-8000-000000000117";
    expect(
      await code(
        sendText({ id: S.conversation, text: "x", clientMessageId: "c-4", replyToId: note }),
      ),
    ).toBe("VALIDATION_FAILED");
    const answer = await sendNote({
      id: S.conversation,
      text: "ok",
      clientMessageId: "c-5",
      replyToId: note,
    });
    expect(answer.deal?.key).toBe(S.deal1Quote);
  });

  it("§4 tag later: once, the same deal again is a safe retry, another deal is 409, a card is refused", async () => {
    const tagged = await tagMessageDeal({
      id: S.conversation,
      messageId: S.untaggedQuestion,
      deal: "DESIGN",
    });
    expect(tagged.deal).toMatchObject({ key: "DESIGN", design: true });
    expect(
      await code(
        tagMessageDeal({ id: S.conversation, messageId: S.untaggedQuestion, deal: "DESIGN" }),
      ),
    ).toBeNull();
    expect(
      await code(
        tagMessageDeal({ id: S.conversation, messageId: S.untaggedQuestion, deal: S.deal1Quote }),
      ),
    ).toBe("CHAT_MESSAGE_ALREADY_TAGGED");
    expect(
      await code(
        tagMessageDeal({
          id: S.conversation,
          messageId: "c4a7d000-0000-4000-8000-000000000104",
          deal: S.deal1Quote,
        }),
      ),
    ).toBe("VALIDATION_FAILED");
    const deals = await getConversationDeals(S.conversation);
    expect(deals.design?.messageCount).toBe(5);
  });
});
