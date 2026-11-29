/**
 * HOP-DONG-API-1 §E2: link của một hàng "Việc của bạn" mở màn gửi ĐÚNG tham số BE mà hàng đã đếm — số trên thẻ bằng số
 * dòng màn mở ra. `work-queues.test.ts` chỉ kiểm chuỗi link; ở đây render thật màn đích với query của link và so lần gọi
 * danh sách đầu tiên với tham số đếm. Màn đích nào render được trong test thì khai ở `TARGETS`.
 */
import { screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { ADMIN_ROUTES, CHAT_PERMISSIONS } from "@/constants";
import { BankTransactionList } from "@/features/bank-transaction/components/BankTransactionList";
import { ChatInbox } from "@/features/chat";
import { workQueueCards, workQueueHref } from "@/features/dashboard";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import type { ReactElement } from "react";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { WorkQueueRow } from "@/features/dashboard";
import type { TestRole } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
});
afterEach(() => vi.restoreAllMocks());

interface Target {
  ui: () => ReactElement;
  role: TestRole;
  extra?: readonly PermissionCode[];
  /** Endpoint danh sách của màn (cùng endpoint hàng đếm). */
  endpoint: string;
  /** Lần gọi của bảng — bỏ lần đếm phụ của màn (vd số trên tab, `size=1`). */
  isTableCall: (params: URLSearchParams) => boolean;
}

const TARGETS: Record<string, Target> = {
  [BANK_TRANSACTION_ROUTES.list]: {
    ui: () => <BankTransactionList />,
    role: "ACCOUNTANT",
    endpoint: "/bank-transactions",
    isTableCall: (params) => params.get("size") !== "1",
  },
  [ADMIN_ROUTES.chat.list]: {
    ui: () => <ChatInbox />,
    role: "SALES_MANAGER",
    // Hàng chat của quản lý cần quyền giám sát; hàng "Khách đang chờ trả lời" của Sale gửi đúng `awaitingReply=true`,
    // không cờ phạm vi (kể cả với người giám sát, mặc định "Tất cả")
    extra: [CHAT_PERMISSIONS.superviseRead],
    endpoint: "/chat/conversations",
    isTableCall: () => true,
  },
};

const TODAY = "2026-11-29";
const rows = (["sales", "sales-lead", "finance"] as const)
  .flatMap((profile) => workQueueCards(profile, TODAY).flatMap((card) => card.rows))
  .filter((row) => row.route in TARGETS);
const PAGING = new Set(["page", "size"]);

describe("§E2 — màn mở từ link gửi đúng tham số BE của lệnh đếm", () => {
  it("có các hàng tiền về chưa gán và các hàng chat", () => {
    const keys = rows.map((row) => row.key);
    expect(keys).toEqual(expect.arrayContaining(["bank-received", "bank-needs-review"]));
    expect(keys).toEqual(expect.arrayContaining(["awaiting-reply", "chats-escalated"]));
  });

  it.each(rows.map((row) => [row.key, row] as const))("%s", async (_key, row: WorkQueueRow) => {
    const target = TARGETS[row.route]!;
    const { get } = mockApi(
      target.role,
      { get: { [target.endpoint]: () => bePage([]) } },
      { extra: target.extra },
    );
    const href = workQueueHref(row);
    renderScreen(target.ui(), target.role, new URL(href, "http://bo.test").search);
    await screen.findAllByRole("heading");
    const first = await vi.waitFor(() => {
      const call = get.mock.calls
        .filter(([url]) => url === target.endpoint)
        .map(([, config]) => (config as { params: URLSearchParams }).params)
        .find(target.isTableCall);
      if (!call) throw new Error(`chưa gọi ${target.endpoint}`);
      return call;
    });
    const sent = Object.fromEntries([...first.entries()].filter(([key]) => !PAGING.has(key)));
    expect(sent).toEqual(row.params);
  });
});
