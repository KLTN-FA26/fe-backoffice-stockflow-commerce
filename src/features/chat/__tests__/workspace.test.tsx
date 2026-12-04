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

type Row = ReturnType<typeof row>;

/** The inbox answers like the BE: `customerId=` narrows to that customer's conversations. */
const customerIdOf = (params: unknown) =>
  (params as URLSearchParams | undefined)?.get("customerId");
const pageOf = (params: unknown) =>
  Number((params as URLSearchParams | undefined)?.get("page") ?? 0);
/** A customer's conversations come two per page here, so the opened row must read every page. */
const CUSTOMER_PAGE = 2;

function renderWorkspace(rows: Row[], search = "", thread = false, customerRows: Row[] = rows) {
  const api = mockApi("SALES_STAFF", {
    get: {
      "/chat/conversations": (params: unknown) => {
        const customerId = customerIdOf(params);
        if (!customerId) return bePage(rows);
        const all = customerRows.filter((r) => r.customerId === customerId);
        const page = pageOf(params);
        const items = all.slice(page * CUSTOMER_PAGE, (page + 1) * CUSTOMER_PAGE);
        return { ...bePage(items, page), hasNext: (page + 1) * CUSTOMER_PAGE < all.length };
      },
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

  it("two tabs with counts (Của tôi · Chưa nhận), no 'Khác' menu, no sort, no filter popover", async () => {
    const api = renderWorkspace([row(CONVERSATION_ID)]);
    const group = await screen.findByRole("group", { name: "Phạm vi hộp thư" });
    expect(await within(group).findByRole("button", { name: /Của tôi\s*3/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(group).getAllByRole("button")).toHaveLength(2);
    expect(within(group).queryByRole("button", { name: /Khác/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Sắp xếp/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Bộ lọc/ })).toBeNull();
    await userEvent.click(within(group).getByRole("button", { name: /Chưa nhận\s*2/ }));
    await waitFor(() => expect(inboxCalls(api).at(-1)).toMatchObject({ unassigned: "true" }));
    expect(inboxCalls(api).at(-1)?.mine).toBeUndefined();
  });

  it("three quick filters, each a BE flag beside the tab's own; pressed again it goes", async () => {
    const api = renderWorkspace([row(CONVERSATION_ID)]);
    const quick = await screen.findByRole("group", { name: "Lọc nhanh" });
    expect(
      within(quick)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Chưa đọc", "Chờ tôi trả lời", "Quá hạn"]);
    await userEvent.click(within(quick).getByRole("button", { name: "Quá hạn" }));
    await waitFor(() =>
      expect(inboxCalls(api).at(-1)).toMatchObject({ mine: "true", overdue: "true" }),
    );
    expect(within(quick).getByRole("button", { name: "Quá hạn" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(within(quick).getByRole("button", { name: "Chưa đọc" }));
    await waitFor(() =>
      expect(inboxCalls(api).at(-1)).toMatchObject({ overdue: "true", unread: "true" }),
    );
    await userEvent.click(within(quick).getByRole("button", { name: "Quá hạn" }));
    await waitFor(() => expect(inboxCalls(api).at(-1)?.overdue).toBeUndefined());
    await userEvent.click(within(quick).getByRole("button", { name: "Chờ tôi trả lời" }));
    await waitFor(() => expect(inboxCalls(api).at(-1)).toMatchObject({ awaitingReply: "true" }));
  });

  it("an old ?scope=overdue link reads as the 'Quá hạn' quick filter on 'Của tôi'", async () => {
    const api = renderWorkspace([row(CONVERSATION_ID)], "?scope=overdue");
    expect(await screen.findByRole("button", { name: "Quá hạn" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(inboxCalls(api)[0]).toMatchObject({ mine: "true", overdue: "true" });
  });

  it("no 'Đã hẹn' view: an old ?scope=snoozed link opens 'Của tôi'", async () => {
    const api = renderWorkspace([row(CONVERSATION_ID)], "?scope=snoozed");
    const group = await screen.findByRole("group", { name: "Phạm vi hộp thư" });
    expect(within(group).getByRole("button", { name: /Của tôi/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByText("Đã hẹn")).toBeNull();
    expect(inboxCalls(api)[0]).toMatchObject({ mine: "true" });
    expect(inboxCalls(api)[0]?.snoozed).toBeUndefined();
  });

  it("a conversation I snoozed stays hidden until its time, then is back in the list", async () => {
    const at = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();
    renderWorkspace([
      row("c-later", {
        customerId: "cu-later",
        customerName: "Khách hẹn sau",
        snoozedUntil: at(2),
        snoozedByMe: true,
      }),
      row("c-due", {
        customerId: "cu-due",
        customerName: "Khách hết hẹn",
        snoozedUntil: at(-1),
        snoozedByMe: true,
      }),
    ]);
    expect(await screen.findByRole("link", { name: /Khách hết hẹn/ })).toBeInTheDocument();
    expect(screen.queryByText("Khách hẹn sau")).toBeNull();
  });

  it("an old ?scope=mentions link still works, shown as a chip that clears it", async () => {
    const api = renderWorkspace([row(CONVERSATION_ID)], "?scope=mentions");
    await screen.findByText("Được nhắc");
    expect(inboxCalls(api)[0]).toMatchObject({ mentioned: "true" });
    await userEvent.click(screen.getByRole("button", { name: "Bỏ lọc xem" }));
    await waitFor(() => expect(inboxCalls(api).at(-1)).toMatchObject({ mine: "true" }));
    expect(inboxCalls(api).at(-1)?.mentioned).toBeUndefined();
  });

  it("the waiting badge: warning under a day, danger after 24 h, with words not colour alone", async () => {
    const since = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
    renderWorkspace([
      row("c-warn", {
        customerId: "cu-xoi",
        customerName: "Xôi Gà",
        waitingOn: "SALES",
        waitingSince: since(2),
      }),
      row("c-late", {
        customerId: "cu-can",
        customerName: "Căn Tin",
        waitingOn: "INTERNAL",
        waitingSince: since(30),
      }),
    ]);
    const warn = await screen.findByTitle("Khách đã chờ 2 giờ");
    expect(warn.className).toMatch(/text-warning-ink/);
    const late = screen.getByTitle("Khách đã chờ 1 ngày, quá hạn");
    expect(late.className).toMatch(/text-danger/);
    expect(within(late).getByText("Khách đã chờ 1 ngày, quá hạn")).toHaveClass("sr-only");
  });
});

describe("one row per customer (owner feedback 2026-12-04)", () => {
  const since = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
  const XOI = "cu-xoi";
  const NAME = "Hộ kinh doanh Xôi Gà Sáng Sớm";
  const general = row("x-general", {
    customerId: XOI,
    customerName: NAME,
    subject: "Hỏi giá ly",
    unread: 2,
    waitingOn: "SALES",
    waitingSince: since(3),
  });
  const tet = row("x-tet", {
    customerId: XOI,
    customerName: NAME,
    project: { id: "p-tet", name: "Bao bì Tết" },
    unread: 1,
    waitingOn: "SALES",
    waitingSince: since(30),
  });
  const cups = row("x-cups", {
    customerId: XOI,
    customerName: NAME,
    project: { id: "p-cups", name: "Ly 12oz" },
  });

  it("a customer with one conversation is a link that opens it directly", async () => {
    renderWorkspace([row(CONVERSATION_ID)]);
    const link = await screen.findByRole("link", { name: /Khách hàng demo/ });
    expect(link.getAttribute("href")).toMatch(new RegExp(`^/admin/chat/${CONVERSATION_ID}`));
    expect(link).not.toHaveAttribute("aria-expanded");
    // Beside it, a chevron for every conversation of the customer, closed
    expect(
      screen.getByRole("button", { name: "Mọi hội thoại của Khách hàng demo" }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("one conversation on the page is not 'only one': the chevron lists the rest (later page, ended, snoozed)", async () => {
    // Page 1 holds one conversation of the demo customer; the BE has two more open (one snoozed) and one ended
    const project = row("d-project", {
      project: { id: "p-1", name: "Ly logo xanh" },
      lastMessageAt: since(1),
    });
    const snoozed = row("d-snoozed", { snoozedUntil: new Date(Date.now() + HOUR).toISOString() });
    const ended = row("d-ended", { status: "RESOLVED" });
    const api = renderWorkspace([row(CONVERSATION_ID)], "", false, [
      row(CONVERSATION_ID),
      project,
      snoozed,
      ended,
    ]);
    const chevron = await screen.findByRole("button", {
      name: "Mọi hội thoại của Khách hàng demo",
    });
    await userEvent.click(chevron);
    expect(chevron).toHaveAttribute("aria-expanded", "true");
    // Asked for every status and the caller's snoozed ones too, page after page
    await waitFor(() =>
      expect(inboxCalls(api).filter((c) => c.customerId === CUSTOMER_ID)).toHaveLength(2),
    );
    const customerCall = api.get.mock.calls.find(
      ([url, config]) =>
        url === "/chat/conversations" &&
        customerIdOf((config as { params: URLSearchParams }).params) === CUSTOMER_ID,
    );
    const sent = (customerCall?.[1] as { params: URLSearchParams }).params;
    expect(sent.getAll("status")).toHaveLength(11);
    expect(sent.get("snoozed")).toBe("INCLUDE");
    expect(sent.get("mine")).toBeNull();
    const list = screen.getByRole("list", { name: "Hội thoại của Khách hàng demo" });
    await waitFor(() => expect(within(list).getAllByRole("link")).toHaveLength(3));
    expect(within(list).getByText("Ly logo xanh")).toBeInTheDocument();
    expect(within(list).getAllByRole("img", { name: /Hẹn nhắc lúc/ })).toHaveLength(1);
    // The row now says how many are still going
    expect(screen.getByRole("link", { name: /Khách hàng demo/ })).toHaveTextContent("3 hội thoại");
    // The ended one waits behind "Cũ (1)"
    const older = within(list).getByRole("button", { name: /Cũ \(1\)/ });
    expect(older).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(older);
    expect(within(list).getAllByRole("link")).toHaveLength(4);
    expect(
      within(screen.getByRole("list", { name: "Cũ (1)" }))
        .getByRole("link")
        .getAttribute("href"),
    ).toMatch(/^\/admin\/chat\/d-ended/);
  });

  it("several: one row with the unread sum and the longest wait; opened, it lists them all, general first", async () => {
    // The BE puts the demo customer first; Xôi Gà has waited longer, so it leads the list
    const api = renderWorkspace([row(CONVERSATION_ID), tet, general], "", false, [
      tet,
      general,
      cups,
    ]);
    const customer = await screen.findByRole("button", { name: /Xôi Gà Sáng Sớm/ });
    expect(customer).toHaveAttribute("aria-expanded", "false");
    // One row for the customer: its name once, the unread of both conversations, one waiting badge (the longest)
    expect(screen.getAllByText("Xôi Gà Sáng Sớm")).toHaveLength(1);
    expect(within(customer).getByText(/3 tin chưa đọc/)).toHaveClass("sr-only");
    expect(within(customer).getByText("2 hội thoại")).toBeInTheDocument();
    expect(within(customer).getAllByTitle(/Khách đã chờ/)).toHaveLength(1);
    expect(within(customer).getByTitle("Khách đã chờ 1 ngày, quá hạn")).toBeInTheDocument();
    expect(within(customer).getByText("Chờ bạn 1 ngày")).toBeInTheDocument();
    // The customer who has waited longest comes first
    const rows = within(screen.getByRole("list", { name: "Danh sách khách" })).getAllByRole(
      "listitem",
    );
    expect(rows[0]).toHaveTextContent("Xôi Gà Sáng Sớm");
    expect(rows[1]).toHaveTextContent("Khách hàng demo");

    await userEvent.click(customer);
    expect(customer).toHaveAttribute("aria-expanded", "true");
    // The opened customer asks for ALL its conversations (no tab flag), every page, not only the list's
    await waitFor(() =>
      expect(inboxCalls(api).filter((call) => call.customerId === XOI)).toHaveLength(2),
    );
    for (const call of inboxCalls(api).filter((c) => c.customerId === XOI))
      expect(call).toMatchObject({ size: "100" });
    expect(
      inboxCalls(api)
        .filter((call) => call.customerId === XOI)
        .map((call) => [call.page, call.mine]),
    ).toEqual([
      ["0", undefined],
      ["1", undefined],
    ]);
    const list = screen.getByRole("list", { name: "Hội thoại của Xôi Gà Sáng Sớm" });
    await waitFor(() => expect(within(list).getAllByRole("link")).toHaveLength(3));
    expect(
      within(list)
        .getAllByRole("link")
        .map((l) => l.getAttribute("href")),
    ).toEqual([
      "/admin/chat/x-general?scope=overdue&sort=WAITING_LONGEST",
      "/admin/chat/x-tet?scope=overdue&sort=WAITING_LONGEST",
      "/admin/chat/x-cups?scope=overdue&sort=WAITING_LONGEST",
    ]);
    expect(within(list).getByText("Trao đổi chung")).toBeInTheDocument();
    expect(within(list).getByText("Bao bì Tết")).toBeInTheDocument();
    await userEvent.click(customer);
    expect(customer).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("list", { name: "Hội thoại của Xôi Gà Sáng Sớm" })).toBeNull();
  });

  it("'@' marks the customer row and the very conversation where someone mentioned me", async () => {
    const mentionedTet = { ...tet, mentioned: true };
    renderWorkspace([general, mentionedTet, row(CONVERSATION_ID)]);
    const customer = await screen.findByRole("button", { name: /Xôi Gà Sáng Sớm/ });
    expect(within(customer).getByRole("img", { name: "Có người nhắc bạn" })).toBeInTheDocument();
    // The customer nobody mentioned me at carries no mark
    const demo = screen.getByRole("link", { name: /Khách hàng demo/ });
    expect(within(demo).queryByRole("img", { name: "Có người nhắc bạn" })).toBeNull();
    await userEvent.click(customer);
    const list = screen.getByRole("list", { name: "Hội thoại của Xôi Gà Sáng Sớm" });
    await waitFor(() => expect(within(list).getAllByRole("link")).toHaveLength(2));
    const [first, second] = within(list).getAllByRole("link");
    expect(first).toHaveTextContent("Trao đổi chung");
    expect(
      within(first as HTMLElement).queryByRole("img", { name: "Có người nhắc bạn" }),
    ).toBeNull();
    expect(second).toHaveTextContent("Bao bì Tết");
    expect(
      within(second as HTMLElement).getByRole("img", { name: "Có người nhắc bạn" }),
    ).toBeInTheDocument();
  });

  it("the customer holding the open conversation is open from the start; that row is aria-current", async () => {
    params.value = { id: "x-tet" };
    renderWorkspace([general, tet]);
    const customer = await screen.findByRole("button", { name: /Xôi Gà Sáng Sớm/ });
    expect(customer).toHaveAttribute("aria-expanded", "true");
    const current = await screen.findByRole("link", { current: "page" });
    expect(current.getAttribute("href")).toMatch(/^\/admin\/chat\/x-tet/);
  });
});
