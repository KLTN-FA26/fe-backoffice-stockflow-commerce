import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { ChatThread, ChatWorkspace, ThreadPlaceholder } from "..";
import {
  CONVERSATION_ID,
  CUSTOMER_ID,
  conversation,
  customerText,
  messagePage,
  overview,
} from "../__fixtures__/chat";

const params = vi.hoisted(() => ({ value: {} as Record<string, string> }));
vi.mock("next/navigation", () => ({
  useParams: () => params.value,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams("scope=overdue&sort=WAITING_LONGEST"),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  params.value = {};
});

const ME = "u-test";
const BASE = `/chat/conversations/${CONVERSATION_ID}`;
const HOUR = 3_600_000;
const COUNTS = { mine: 3, queue: 2, overdue: 1, mentions: 4, snoozed: 0, escalatedToMe: 0 };

const row = (id: string, over: Record<string, unknown> = {}) => ({
  ...conversation,
  id,
  assignedAgentId: ME,
  ...over,
});

function inboxCalls(api: ReturnType<typeof mockApi>) {
  return api.get.mock.calls
    .filter(([url]) => url === "/chat/conversations")
    .map(([, config]) =>
      Object.fromEntries((config as { params: URLSearchParams }).params.entries()),
    );
}

function renderWorkspace(rows: unknown[], search = "", thread = false) {
  const api = mockApi("SALES_STAFF", {
    get: {
      "/chat/conversations": () => bePage(rows),
      "/chat/inbox/counts": () => COUNTS,
      [BASE]: () => row(CONVERSATION_ID),
      [`${BASE}/messages`]: () => messagePage([customerText]),
      [`${BASE}/events`]: () => [],
      [`/chat/customers/${CUSTOMER_ID}/overview`]: () => overview,
    },
  });
  renderScreen(
    <ChatWorkspace>
      {thread ? <ChatThread id={CONVERSATION_ID} /> : <ThreadPlaceholder />}
    </ChatWorkspace>,
    "SALES_STAFF",
    search,
  );
  return api;
}

describe("workspace (§4.1)", () => {
  it("/admin/chat: the list and the placeholder 'Chọn một hội thoại'", async () => {
    renderWorkspace([row(CONVERSATION_ID)]);
    expect(await screen.findByText("Chọn một hội thoại")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Hộp thư" })).toBeInTheDocument();
  });

  it("/admin/chat/{id}: the row is selected and the thread + customer panes render", async () => {
    params.value = { id: CONVERSATION_ID };
    renderWorkspace([row(CONVERSATION_ID)], "", true);
    const link = await screen.findByRole("link", { name: /Khách hàng demo/ });
    expect(link).toHaveAttribute("aria-current", "page");
    expect(await screen.findByRole("region", { name: "Hội thoại" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Thông tin khách hàng" })).toBeInTheDocument();
  });

  it("row links keep the list's filters (they live on the URL)", async () => {
    renderWorkspace([row(CONVERSATION_ID)]);
    const link = await screen.findByRole("link", { name: /Khách hàng demo/ });
    expect(link).toHaveAttribute(
      "href",
      `/admin/chat/${CONVERSATION_ID}?scope=overdue&sort=WAITING_LONGEST`,
    );
  });

  it("scope tabs carry the counts; 'Khác' holds Được nhắc / Đã hẹn; a scope is a BE flag", async () => {
    const api = renderWorkspace([row(CONVERSATION_ID)]);
    const group = await screen.findByRole("group", { name: "Phạm vi hộp thư" });
    expect(await within(group).findByRole("button", { name: /Của tôi\s*3/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(group).getByRole("button", { name: /Hàng chờ\s*2/ })).toBeInTheDocument();
    await userEvent.click(within(group).getByRole("button", { name: /Khác/ }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: /Được nhắc/ }));
    await waitFor(() => expect(inboxCalls(api).at(-1)).toMatchObject({ mentioned: "true" }));
  });

  it("'Khách chờ lâu nhất trước' sends sort=WAITING_LONGEST", async () => {
    const api = renderWorkspace([row(CONVERSATION_ID)]);
    await userEvent.click(await screen.findByRole("button", { name: /Sắp xếp/ }));
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Khách chờ lâu nhất trước" }),
    );
    await waitFor(() => expect(inboxCalls(api).at(-1)).toMatchObject({ sort: "WAITING_LONGEST" }));
  });

  it("the waiting badge: warning under a day, danger after 24 h, with words not colour alone", async () => {
    const since = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
    renderWorkspace([
      row("c-warn", { customerName: "Xôi Gà", waitingOn: "SALES", waitingSince: since(2) }),
      row("c-late", { customerName: "Căn Tin", waitingOn: "INTERNAL", waitingSince: since(30) }),
    ]);
    const warn = await screen.findByTitle("Khách đã chờ 2 giờ");
    expect(warn.className).toMatch(/text-warning-ink/);
    const late = screen.getByTitle("Khách đã chờ 1 ngày, quá hạn");
    expect(late.className).toMatch(/text-danger/);
    expect(within(late).getByText("Khách đã chờ 1 ngày, quá hạn")).toHaveClass("sr-only");
  });
});
