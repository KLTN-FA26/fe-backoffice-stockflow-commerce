/**
 * Mock route của trợ lý AI (BE `com.stockflow.assistant`). Cổng quyền như `@RequiresPermission` của BE: tính theo mã quyền
 * của tài khoản demo (`mockGrantsOf`), không theo tên vai trò. Không import `mock-data.ts`.
 *
 * `setMockAssistantModelOff(true)` giả lập trợ lý tắt: lệnh có mô hình trả 503 (`ASSISTANT_UNAVAILABLE` cho nháp,
 * `ASSISTANT_DISABLED` cho chat), lệnh không mô hình vẫn trả lời (contract §0.5).
 */
import { ASSISTANT_API, ASSISTANT_PERMISSIONS } from "@/constants/assistant";

import { useAuthStore } from "@/lib/auth/auth-store";

import {
  findCollectable,
  mockCollectionItems,
  mockCollectionRows,
  mockMatchSuggestions,
  mockNextSteps,
  mockReminderDraft,
  mockWorkQueue,
} from "./mock-assistant-data";
import {
  mockAnswer,
  mockCapabilities,
  mockCarton,
  mockChatDraft,
  mockChatSummary,
  mockConversations,
  mockErrorExplanation,
  mockFollowUps,
  mockMarkedAnswers,
  mockPriceReview,
  mockProducerDraft,
  mockTodayCard,
  mockTranscript,
  mockUsage,
  startMockConversation,
} from "./mock-assistant-fixtures";
import { registerMockRoute } from "./mock-adapter";
import { bodyOf, fail, noContent, ok, pathParams, queryOf } from "./mock-route-utils";
import { mockGrantsOf } from "./mock-user-grants";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { MockResponseShape } from "./mock-route-utils";

let modelOff = false;
/** Test / demo: giả lập trợ lý tắt ở BE. */
export function setMockAssistantModelOff(off: boolean): void {
  modelOff = off;
}

const P = ASSISTANT_PERMISSIONS;
const A = ASSISTANT_API;

function guard(
  permissions: readonly PermissionCode[],
  handler: (config: AxiosRequestConfig) => MockResponseShape,
) {
  return (config: AxiosRequestConfig): MockResponseShape => {
    const user = useAuthStore.getState().user;
    if (!user) return fail(401, "UNAUTHENTICATED", "Not signed in");
    const grants = mockGrantsOf(user.userId);
    if (!permissions.every((code) => grants.has(code)))
      return fail(403, "FORBIDDEN", "Access denied");
    return handler(config);
  };
}

const draftOff = () => fail(503, "ASSISTANT_UNAVAILABLE", "The assistant is not available");
const id = (config: AxiosRequestConfig, key: string) => pathParams(config)[key] ?? "";

export function registerAssistantMockRoutes(): void {
  registerMockRoute(
    "GET",
    A.workQueue,
    guard([P.conversationsRead], (config) => {
      const warehouse = queryOf(config).get("warehouse");
      if (warehouse && !/^[a-z0-9_-]+$/i.test(warehouse))
        return fail(404, "WAREHOUSE_NOT_FOUND", "Warehouse not found");
      return ok(mockWorkQueue(warehouse));
    }),
  );
  registerMockRoute(
    "GET",
    "/assistant/orders/:orderNumber/next-steps",
    guard([P.nextSteps], (c) => ok(mockNextSteps(id(c, "orderNumber")))),
  );
  registerMockRoute(
    "GET",
    "/assistant/quotes/:quoteId/price-review",
    guard([P.priceReview], (c) => ok(mockPriceReview(id(c, "quoteId")))),
  );
  registerMockRoute(
    "GET",
    "/assistant/bank-transactions/:id/match-suggestions",
    guard([P.matchSuggestions], (c) => ok(mockMatchSuggestions(id(c, "id")))),
  );
  registerMockRoute(
    "GET",
    A.collections,
    guard([P.collections], () => {
      const items = mockCollectionRows();
      return ok({ items: items.slice(0, 50), total: items.length, truncated: items.length > 50 });
    }),
  );
  registerMockRoute(
    "POST",
    "/assistant/collections/:id/reminder-draft",
    guard([P.collections], (c) => {
      if (modelOff) return draftOff();
      const installment = findCollectable(id(c, "id"));
      if (!installment) return fail(404, "INSTALLMENT_NOT_FOUND", "Installment not found");
      if (!mockCollectionItems().some((item) => item.installmentId === installment.installmentId))
        return fail(409, "INSTALLMENT_NOT_DUE_SOON", "The installment is not due within 7 days");
      const tone = bodyOf(c).tone === "FIRM" ? "FIRM" : "GENTLE";
      return ok({ draft: mockReminderDraft(installment, tone) });
    }),
  );
  registerMockRoute(
    "GET",
    "/assistant/cartons/:lpn/investigation",
    guard([P.cartonInvestigation], (c) => {
      const lpn = id(c, "lpn");
      if (!lpn.toUpperCase().startsWith("LPN"))
        return fail(404, "STOCK_PACKAGE_NOT_FOUND", "Carton not found");
      return ok(mockCarton(lpn));
    }),
  );
  registerMockRoute(
    "GET",
    A.productionFollowUps,
    guard([P.productionFollowUps], () => ok(mockFollowUps())),
  );
  registerMockRoute(
    "POST",
    "/assistant/production-follow-ups/:id/message-draft",
    guard([P.producerMessageDraft], (c) =>
      modelOff ? draftOff() : ok({ draft: mockProducerDraft(id(c, "id")) }),
    ),
  );
  registerMockRoute(
    "POST",
    "/assistant/chat/conversations/:id/reply-draft",
    guard([P.chatDrafts], (c) =>
      modelOff ? draftOff() : ok(mockChatDraft(id(c, "id"), String(bodyOf(c).instruction ?? ""))),
    ),
  );
  registerMockRoute(
    "POST",
    "/assistant/chat/conversations/:id/summary",
    guard([P.chatDrafts], (c) => (modelOff ? draftOff() : ok(mockChatSummary(id(c, "id"))))),
  );
  registerMockRoute(
    "GET",
    "/assistant/error-explanations/:code",
    guard([P.conversationsRead], (c) => {
      const code = id(c, "code");
      if (!/^[A-Z][A-Z0-9_]+$/.test(code)) return fail(404, "NOT_FOUND", "Not an error code");
      return ok(mockErrorExplanation(code));
    }),
  );
  // Khung chat
  registerMockRoute(
    "GET",
    A.capabilities,
    guard([P.conversationsRead], () => ok(mockCapabilities())),
  );
  registerMockRoute(
    "GET",
    A.today,
    guard([P.conversationsRead], () => ok(mockTodayCard())),
  );
  registerMockRoute(
    "GET",
    A.conversations,
    guard([P.conversationsRead], (c) =>
      ok(
        mockConversations(
          Number(queryOf(c).get("page") ?? 0),
          Number(queryOf(c).get("size") ?? 20),
        ),
      ),
    ),
  );
  registerMockRoute(
    "POST",
    A.conversations,
    guard([P.conversationsCreate], () =>
      modelOff
        ? fail(503, "ASSISTANT_DISABLED", "The assistant is disabled")
        : ok(startMockConversation(), 201),
    ),
  );
  registerMockRoute(
    "GET",
    "/assistant/conversations/:id/messages",
    guard([P.conversationsRead], (c) => {
      const transcript = mockTranscript(id(c, "id"));
      return transcript ? ok(transcript) : fail(404, "NOT_FOUND", "Conversation not found");
    }),
  );
  registerMockRoute(
    "POST",
    "/assistant/conversations/:id/messages",
    guard([P.conversationsCreate], (c) => {
      if (modelOff) return fail(503, "ASSISTANT_DISABLED", "The assistant is disabled");
      const answer = mockAnswer(id(c, "id"), String(bodyOf(c).text ?? ""));
      return answer ? ok(answer) : fail(404, "NOT_FOUND", "Conversation not found");
    }),
  );
  registerMockRoute(
    "POST",
    "/assistant/conversations/:id/messages/:messageId/feedback",
    guard([P.conversationsCreate], () => noContent()),
  );
  // Quản trị
  registerMockRoute(
    "GET",
    A.markedAnswers,
    guard([P.feedbackRead], () => ok(mockMarkedAnswers())),
  );
  registerMockRoute(
    "GET",
    A.usage,
    guard([P.usageRead], (c) => {
      const q = queryOf(c);
      return ok(mockUsage(q.get("from"), q.get("to")));
    }),
  );
}
