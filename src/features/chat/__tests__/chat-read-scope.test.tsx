/**
 * HOP-DONG-API-1 §E3 / §C-C — phạm vi đọc chat (QUYET-DINH A1-A5): "Tất cả" chỉ cho người giám sát, cờ URL theo tên BE,
 * 404 nói "không còn phụ trách" kèm đường về hộp thư, @nhắc chỉ người đọc được hội thoại.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { CHAT_PERMISSIONS } from "@/constants";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { ChatThread } from "..";
import { ChatInbox } from "../__fixtures__/workspace";
import {
  CONVERSATION_ID,
  conversation,
  customerText,
  messagePage,
  overview,
} from "../__fixtures__/chat";

import type { TestRole } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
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
// Composer drafts live in localStorage (D12.4): never carry one into the next test
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const INBOX = "/chat/conversations";
const inboxCalls = (api: ReturnType<typeof mockApi>) =>
  api.get.mock.calls
    .filter(([url]) => url === INBOX)
    .map(([, config]) => Object.fromEntries((config as { params: URLSearchParams }).params));

function renderInbox(role: TestRole, search = "", supervisor = false) {
  const api = mockApi(
    role,
    { get: { [INBOX]: () => bePage([conversation]) } },
    // The BE grants chat-supervision "all" (V20261124000300): READ shows "Tất cả", UPDATE assigns from "Chưa nhận"
    supervisor ? { extra: [CHAT_PERMISSIONS.superviseRead, CHAT_PERMISSIONS.supervise] } : {},
  );
  renderScreen(<ChatInbox />, role, search);
  return api;
}

describe("Hộp thư — phạm vi theo quyền (§E3)", () => {
  it("Sale: không có 'Tất cả', mặc định 'Của tôi' ngay từ lần gọi đầu; hàng chờ gọi là 'Chưa nhận'", async () => {
    const api = renderInbox("SALES_STAFF");
    await screen.findByText("Báo giá ly logo xanh");
    const group = screen.getByRole("group", { name: "Phạm vi hộp thư" });
    expect(within(group).queryByRole("button", { name: "Tất cả" })).toBeNull();
    expect(within(group).getByRole("button", { name: "Chưa nhận" })).toBeInTheDocument();
    expect(within(group).queryByRole("button", { name: "Hàng chờ" })).toBeNull();
    const calls = inboxCalls(api);
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) expect(call.mine).toBe("true");
  });

  it("Sale mở ?scope=all → bị đổi thành 'Của tôi' (BE cũng chỉ trả hội thoại họ đọc được)", async () => {
    const api = renderInbox("SALES_STAFF", "?scope=all");
    await screen.findByText("Báo giá ly logo xanh");
    for (const call of inboxCalls(api)) expect(call.mine).toBe("true");
    expect(
      within(screen.getByRole("group", { name: "Phạm vi hộp thư" })).getByRole("button", {
        name: "Của tôi",
      }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("Sales Manager không có chat-supervision:READ: cũng không có 'Tất cả'", async () => {
    const api = renderInbox("SALES_MANAGER");
    await screen.findByText("Báo giá ly logo xanh");
    expect(screen.queryByRole("button", { name: "Tất cả" })).toBeNull();
    expect(inboxCalls(api)[0]?.mine).toBe("true");
  });

  it("không nhận / phân công được (không chat-conversations:UPDATE, không chat-supervision:UPDATE): không có 'Chưa nhận'; link ?unassigned=true vẫn mở, thành chip", async () => {
    const api = renderInbox("SALES_MANAGER", "?unassigned=true");
    await screen.findByText("Báo giá ly logo xanh");
    const group = screen.getByRole("group", { name: "Phạm vi hộp thư" });
    expect(within(group).queryByRole("button", { name: "Chưa nhận" })).toBeNull();
    expect(inboxCalls(api)[0]?.unassigned).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Bỏ lọc xem" }));
    await waitFor(() => expect(inboxCalls(api).at(-1)?.unassigned).toBeUndefined());
    expect(inboxCalls(api).at(-1)?.mine).toBe("true");
  });

  it("người giám sát: đúng 3 tab (Của tôi · Chưa nhận · Tất cả), 'Tất cả' là mặc định (không cờ phạm vi)", async () => {
    const api = renderInbox("SALES_MANAGER", "", true);
    await screen.findByText("Báo giá ly logo xanh");
    const group = screen.getByRole("group", { name: "Phạm vi hộp thư" });
    expect(
      within(group)
        .getAllByRole("button")
        .map((b) => b.textContent?.replace(/\d+/g, "").trim()),
    ).toEqual(["Của tôi", "Chưa nhận", "Tất cả"]);
    expect(screen.getByRole("button", { name: "Tất cả" })).toHaveAttribute("aria-pressed", "true");
    const first = inboxCalls(api)[0];
    expect(first?.mine).toBeUndefined();
    expect(first?.unassigned).toBeUndefined();
  });

  it("Kế toán (không có quyền chat): trang bị chặn, không gọi hộp thư", async () => {
    const api = renderInbox("ACCOUNTANT");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(inboxCalls(api)).toHaveLength(0);
  });
});

describe("Hộp thư — tham số URL theo tên BE (C-1, liên kết từ 'Việc của bạn')", () => {
  it("?scope=mine&unread=1 → mine=true&unread=true; nút lọc nhanh 'Chưa đọc' bật, bấm lại thì bỏ", async () => {
    const api = renderInbox("SALES_STAFF", "?scope=mine&unread=1");
    await screen.findByText("Báo giá ly logo xanh");
    expect(inboxCalls(api)[0]).toMatchObject({ mine: "true", unread: "true", page: "0" });
    const unread = screen.getByRole("button", { name: "Chưa đọc" });
    expect(unread).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(unread);
    await waitFor(() => expect(inboxCalls(api).at(-1)?.unread).toBeUndefined());
  });

  // Ô "Khách đang chờ trả lời" (BE `awaitingReply`, nhánh sửa BE-1): phạm vi riêng của BE → không thêm `mine` / `unread`
  it.each([
    ["SALES_STAFF", false],
    ["SALES_MANAGER", true],
  ] as const)(
    "%s mở ?awaitingReply=1 → gửi đúng awaitingReply=true, không cờ phạm vi; 'Chờ tôi trả lời' bật, bấm lại thì bỏ",
    async (role, supervisor) => {
      const api = renderInbox(role, "?awaitingReply=1", supervisor);
      await screen.findByText("Báo giá ly logo xanh");
      const first = inboxCalls(api)[0];
      expect(first).toEqual({ awaitingReply: "true", page: "0", size: "50", sort: "UPDATED" });
      const quick = screen.getByRole("group", { name: "Lọc nhanh" });
      const awaiting = within(quick).getByRole("button", { name: "Chờ tôi trả lời" });
      expect(awaiting).toHaveAttribute("aria-pressed", "true");
      for (const button of within(quick).queryAllByRole("button", { pressed: true }))
        expect(button).not.toHaveAccessibleName(/Quá hạn|Chưa đọc/);
      await userEvent.click(awaiting);
      await waitFor(() => expect(inboxCalls(api).at(-1)?.awaitingReply).toBeUndefined());
      expect(awaiting).toHaveAttribute("aria-pressed", "false");
    },
  );

  it("?awaitingReply=1 rồi bấm 'Của tôi' → ghi rõ scope=mine, vẫn giữ awaitingReply", async () => {
    const api = renderInbox("SALES_STAFF", "?awaitingReply=1");
    await screen.findByText("Báo giá ly logo xanh");
    await userEvent.click(screen.getByRole("button", { name: "Của tôi" }));
    await waitFor(() =>
      expect(inboxCalls(api).at(-1)).toMatchObject({ awaitingReply: "true", mine: "true" }),
    );
  });

  it.each([
    ["?unassigned=true", "unassigned", "Chưa nhận"],
    ["?overdue=true", "overdue", "Quá hạn"],
  ])("người giám sát mở %s → gửi %s=true, nút '%s' bật", async (search, flag, label) => {
    const api = renderInbox("SALES_MANAGER", search, true);
    await screen.findByText("Báo giá ly logo xanh");
    expect(inboxCalls(api)[0]?.[flag]).toBe("true");
    expect(screen.getByRole("button", { name: label })).toHaveAttribute("aria-pressed", "true");
  });

  // §E6 "Mở chat" → `/admin/chat?customerId=`: Sale đọc mọi hội thoại của khách mình phụ trách / lo thay (QUYET-DINH
  // A3/B4) kể cả hội thoại đang ở hàng chờ hay giao đồng nghiệp — không ép `mine=true`, BE tự giới hạn phạm vi đọc
  it("Sale mở ?customerId=c1 → lần gọi đầu không có cờ phạm vi; hộp thư thường vẫn mine=true", async () => {
    const api = renderInbox("SALES_STAFF", "?customerId=c1");
    await screen.findByText("Báo giá ly logo xanh");
    const first = inboxCalls(api)[0];
    expect(first).toMatchObject({ customerId: "c1" });
    expect(first?.mine).toBeUndefined();
    expect(first?.unassigned).toBeUndefined();
    expect(first?.overdue).toBeUndefined();
    const group = screen.getByRole("group", { name: "Phạm vi hộp thư" });
    expect(within(group).queryByRole("button", { name: "Tất cả" })).toBeNull();
    // Chọn "Của tôi" rõ ràng thì gửi mine=true cùng customerId
    await userEvent.click(within(group).getByRole("button", { name: "Của tôi" }));
    await waitFor(() =>
      expect(inboxCalls(api).at(-1)).toMatchObject({ mine: "true", customerId: "c1" }),
    );
  });

  it("Sale mở ?customerId=c1&scope=mine → giữ mine=true (phạm vi đã ghi rõ)", async () => {
    const api = renderInbox("SALES_STAFF", "?customerId=c1&scope=mine");
    await screen.findByText("Báo giá ly logo xanh");
    expect(inboxCalls(api)[0]).toMatchObject({ mine: "true", customerId: "c1" });
  });

  it("?status=ESCALATED và ?customerId= gửi nguyên văn", async () => {
    const api = renderInbox("SALES_MANAGER", "?status=ESCALATED&customerId=cus-1", true);
    await screen.findByText("Báo giá ly logo xanh");
    expect(inboxCalls(api)[0]).toMatchObject({ status: "ESCALATED", customerId: "cus-1" });
  });

  it("Quản lý: viên giữa là 'Chờ quản lý xử lý', bật thì gửi status=ESCALATED và không lặp thành thẻ lọc", async () => {
    const api = renderInbox("SALES_MANAGER", "", true);
    await screen.findByText("Báo giá ly logo xanh");
    const quick = screen.getByRole("group", { name: "Lọc nhanh" });
    expect(
      within(quick)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Chưa đọc", "Chờ quản lý xử lý", "Quá hạn"]);
    const handedUp = within(quick).getByRole("button", { name: "Chờ quản lý xử lý" });
    await userEvent.click(handedUp);
    await waitFor(() => expect(inboxCalls(api).at(-1)).toMatchObject({ status: "ESCALATED" }));
    expect(handedUp).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: /Xoá|Bỏ lọc/ })).toBeNull();
    await userEvent.click(handedUp);
    await waitFor(() => expect(inboxCalls(api).at(-1)?.status).toBeUndefined());
  });

  it("Sale mở link ?status=ESCALATED: viên giữa vẫn là 'Chờ tôi trả lời', trạng thái hiện thành thẻ lọc", async () => {
    renderInbox("SALES_STAFF", "?status=ESCALATED");
    await screen.findByText("Báo giá ly logo xanh");
    const quick = screen.getByRole("group", { name: "Lọc nhanh" });
    expect(within(quick).getByRole("button", { name: "Chờ tôi trả lời" })).toBeInTheDocument();
    expect(screen.getByText("Chờ quản lý xử lý")).toBeInTheDocument();
  });
});

const BASE = `/chat/conversations/${CONVERSATION_ID}`;

describe("Hội thoại không đọc được (C-2, QUYET-DINH A2)", () => {
  it("404 → 'không còn phụ trách' + đường về hộp thư, không có 'Thử lại'", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [BASE]: () => {
          throw apiError(404, "CHAT_CONVERSATION_NOT_FOUND");
        },
        [`${BASE}/messages`]: () => {
          throw apiError(404, "CHAT_CONVERSATION_NOT_FOUND");
        },
      },
    });
    renderScreen(<ChatThread id={CONVERSATION_ID} />, "SALES_STAFF");
    expect(
      await screen.findByText(/Không tìm thấy hội thoại hoặc bạn không còn phụ trách khách này/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về hộp thư" })).toHaveAttribute("href", "/admin/chat");
    expect(screen.queryByRole("button", { name: "Thử lại" })).toBeNull();
  });

  it("lỗi khác (500) vẫn có 'Thử lại'", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [BASE]: () => {
          throw apiError(500, "INTERNAL_ERROR");
        },
        [`${BASE}/messages`]: () => messagePage([customerText]),
      },
    });
    renderScreen(<ChatThread id={CONVERSATION_ID} />, "SALES_STAFF");
    expect(await screen.findByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });
});

describe("@nhắc chỉ người đọc được hội thoại (C-5, QUYET-DINH A4)", () => {
  const LAN = { id: "11111111-1111-4111-8111-111111111111", name: "Lê Lan", roles: [] };

  it("409 CHAT_MENTION_NOT_READER → câu lỗi tại chỗ nêu tên người đó, ghi chú giữ nguyên", async () => {
    const api = mockApi("SALES_STAFF", {
      get: {
        [BASE]: () => ({ ...conversation, assignedAgentId: "u-test" }),
        [`${BASE}/messages`]: () => messagePage([customerText]),
        [`/chat/customers/${conversation.customerId}/overview`]: () => overview,
        "/chat/staff": () => [LAN],
      },
      post: {
        [`${BASE}/notes`]: () => {
          throw apiError(409, "CHAT_MENTION_NOT_READER", undefined, "BE message", {
            userIds: [LAN.id],
          });
        },
      },
    });
    renderScreen(<ChatThread id={CONVERSATION_ID} />, "SALES_STAFF");
    await userEvent.click(await screen.findByRole("radio", { name: "Ghi chú nội bộ" }));
    const box = screen.getByLabelText("Ghi chú nội bộ");
    await userEvent.type(box, "Nhờ @Lê");
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        "/chat/staff",
        expect.objectContaining({
          params: expect.objectContaining({ conversationId: CONVERSATION_ID }),
        }),
      ),
    );
    await userEvent.click(await screen.findByRole("option", { name: /Lê Lan/ }));
    await userEvent.type(box, "xem giúp");
    await userEvent.click(screen.getByRole("button", { name: "Lưu ghi chú" }));
    expect(
      await screen.findByText(/Lê Lan không xem được hội thoại này .*chuyển hội thoại/),
    ).toBeInTheDocument();
    expect(box).toHaveValue("Nhờ @Lê Lan xem giúp");
  });
});
