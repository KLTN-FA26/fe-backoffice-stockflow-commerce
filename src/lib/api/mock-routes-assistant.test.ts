/** Mock route trợ lý: cổng quyền như BE, response parse được bằng schema FE, trợ lý tắt → 503. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { useAuthStore } from "@/lib/auth/auth-store";

import { draftReminder, getCollections, getWorkQueue } from "@/features/assistant/api";
import { askQuestion, listMarkedAnswers, startConversation } from "@/features/assistant/api-chat";

import { api } from "./client";
import { activateMockAdapter } from "./mock-adapter";
import { setMockAssistantModelOff } from "./mock-routes-assistant";

vi.setConfig({ testTimeout: 30_000 });
const originalAdapter = api.defaults.adapter;

function signIn(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      username: userId,
      fullName: userId,
      email: "x@example.test",
      roles: [],
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
}

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
afterEach(() => setMockAssistantModelOff(false));
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("mock trợ lý", () => {
  it("Kế toán: hàng việc và danh sách cần thu parse được", async () => {
    signIn("USER-ACC-01");
    const queue = await getWorkQueue();
    expect(queue.sections.some((s) => s.failed)).toBe(true);
    const collections = await getCollections();
    expect(collections.total).toBeGreaterThanOrEqual(collections.items.length);
  });

  it("Kho không có payment-installments:READ → 403", async () => {
    signIn("USER-WH-01");
    await expect(getCollections()).rejects.toMatchObject({ status: 403 });
  });

  it("Sale không xem được câu trả lời bị chấm sai; quản trị xem được", async () => {
    signIn("USER-SALE-01");
    await expect(listMarkedAnswers({ size: 50 })).rejects.toMatchObject({ status: 403 });
    signIn("USER-ADMIN-01");
    expect((await listMarkedAnswers({ size: 50 })).items.length).toBeGreaterThan(0);
  });

  it("trợ lý tắt: chat 503 ASSISTANT_DISABLED, nháp 503 ASSISTANT_UNAVAILABLE", async () => {
    signIn("USER-ADMIN-01");
    const conversation = await startConversation();
    const answer = await askQuestion(conversation.id, { text: "Đơn nào đang giữ?" });
    expect(answer.answer).toContain("Đơn nào đang giữ?");
    setMockAssistantModelOff(true);
    await expect(askQuestion(conversation.id, { text: "x" })).rejects.toMatchObject({
      status: 503,
      code: "ASSISTANT_DISABLED",
    });
    const item = (await getCollections()).items[0];
    if (item)
      await expect(draftReminder(item.installmentId, { tone: "GENTLE" })).rejects.toMatchObject({
        code: "ASSISTANT_UNAVAILABLE",
      });
  });
});
