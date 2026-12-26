import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CHAT_PROJECT_LABELS } from "@/constants/chat-projects";
import { CHAT_DEAL_LABELS as L } from "@/constants/labels-chat-deal";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { ChatThread } from "..";
import { CONVERSATION_ID, CUSTOMER_ID, conversation, overview } from "../__fixtures__/chat";
import { chatMessageSchema } from "../schemas";
import { dealFilterForm, mayTagMessage, outgoingDeal } from "../selectors-deal";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const ME = "u-test";
const BASE = `/chat/conversations/${CONVERSATION_ID}`;
const K1 = "q-0012";
const K2 = "q-0019";

const base = { conversationId: CONVERSATION_ID, attachments: [], mentions: [], deleted: false };
const deal1 = {
  key: K1,
  design: false,
  label: "QT-0012 · SO-0034",
  quoteId: K1,
  quoteNumber: "QT-0012",
  orderId: "o-0034",
  orderNumber: "SO-0034",
};
const deal2 = { key: K2, design: false, label: "QT-0019", quoteId: K2, quoteNumber: "QT-0019" };

const quoteCard = {
  ...base,
  id: "m-quote",
  seq: 1,
  kind: "CARD",
  visibility: "CUSTOMER",
  senderType: "SYSTEM",
  body: "Báo giá QT-0019",
  card: {
    kind: "QUOTE",
    state: "OPEN",
    payload: { quoteId: K2, number: "QT-0019", status: "SENT" },
    customerActions: [],
    staffActions: [],
  },
  sentAt: "2026-12-04T01:00:00Z",
  deal: deal2,
};
const taggedText = {
  ...base,
  id: "m-tagged",
  seq: 2,
  kind: "TEXT",
  visibility: "CUSTOMER",
  senderType: "CUSTOMER",
  senderName: "Lê Thu Hà",
  body: "Đợt 3 bên mình chuyển sau lô 2",
  sentAt: "2026-12-04T02:00:00Z",
  deal: deal1,
};
const looseText = {
  ...base,
  id: "m-loose",
  seq: 3,
  kind: "TEXT",
  visibility: "CUSTOMER",
  senderType: "CUSTOMER",
  senderName: "Lê Thu Hà",
  body: "Kho có nhận hàng thứ Bảy không?",
  sentAt: "2026-12-04T03:00:00Z",
};

const dossier = (key: string, extra: Record<string, unknown> = {}) => ({
  key,
  label: null,
  messageCount: 1,
  quote: { id: key, number: key.toUpperCase(), status: "SENT" },
  order: null,
  contract: null,
  installments: null,
  shipping: null,
  invoices: [],
  requests: [],
  ...extra,
});

const fullDeal = dossier(K1, {
  label: "QT-0012 · SO-0034",
  quote: { id: K1, number: "QT-0012", status: "CONVERTED" },
  order: {
    id: "o-0034",
    number: "SO-0034",
    status: "PARTIALLY_FULFILLED",
    total: 96_800_000,
    currency: "VND",
  },
  contract: { id: "c-0021", number: "HD-0021", status: "SIGNED" },
  installments: {
    paid: 2,
    total: 3,
    paidAmount: 67_760_000,
    totalAmount: 96_800_000,
    outstanding: 29_040_000,
  },
  shipping: {
    deliveryBatches: 2,
    shipments: [{ id: "s-7", code: "SH-0007", status: "DELIVERED", deliveryBatchSeq: 1 }],
  },
  invoices: [
    {
      id: "e-1",
      code: "EI-1",
      symbol: "C26TAA",
      invoiceNumber: 123,
      grandTotal: 48_400_000,
      status: "ISSUED",
    },
  ],
});
const quoteDeal = dossier(K2, {
  label: "QT-0019",
  quote: { id: K2, number: "QT-0019", status: "SENT" },
});

function deals(list: unknown[]) {
  return {
    conversationId: CONVERSATION_ID,
    total: 3,
    untagged: 1,
    design: { key: "DESIGN", messageCount: 0 },
    deals: list,
  };
}

function renderThread(
  options: {
    deals?: unknown[];
    over?: Record<string, unknown>;
    postMessage?: (params: unknown, body: unknown) => unknown;
    get?: Record<string, () => unknown>;
    post?: Record<string, (params: unknown, body: unknown) => unknown>;
  } = {},
) {
  const items = [looseText, taggedText, quoteCard];
  const api = mockApi("SALES_STAFF", {
    get: {
      [BASE]: () => ({ ...conversation, assignedAgentId: ME, ...options.over }),
      [`${BASE}/messages`]: (params) => {
        const deal = (params as { deal?: string } | undefined)?.deal;
        const shown = deal ? items.filter((m) => "deal" in m && m.deal?.key === deal) : items;
        return { items: shown, lastSeq: 3 };
      },
      [`${BASE}/events`]: () => [],
      [`${BASE}/deals`]: () => deals(options.deals ?? [fullDeal, quoteDeal]),
      [`/chat/customers/${CUSTOMER_ID}/overview`]: () => overview,
      ...options.get,
    },
    post: {
      [`${BASE}/messages`]: options.postMessage ?? (() => ({ ...looseText, id: "m-new", seq: 4 })),
      [`${BASE}/messages/m-loose/deal`]: () => ({ ...looseText, deal: deal2 }),
      ...options.post,
    },
  });
  renderScreen(<ChatThread id={CONVERSATION_ID} />, "SALES_STAFF");
  return api;
}

const filterRow = () => screen.findByRole("group", { name: L.filterRow });
const sentBodies = (api: ReturnType<typeof renderThread>) =>
  api.post.mock.calls.filter(([url]) => url === `${BASE}/messages`).map(([, body]) => body);

async function send(text: string) {
  await userEvent.type(screen.getByLabelText("Tin nhắn cho khách"), text);
  await userEvent.keyboard("{Control>}{Enter}{/Control}");
}

describe("chat by deal — pure rules", () => {
  it("chips under four deals, one dropdown from four (owner decision)", () => {
    expect(dealFilterForm(0)).toBe("chips");
    expect(dealFilterForm(3)).toBe("chips");
    expect(dealFilterForm(4)).toBe("menu");
    expect(dealFilterForm(7)).toBe("menu");
  });

  it("a typed message joins the filter's deal unless × dropped it; a reply also names what it quotes", () => {
    expect(outgoingDeal({ reply: null, filter: null, dropped: false })).toEqual({
      replyToId: null,
      deal: null,
    });
    expect(outgoingDeal({ reply: null, filter: K2, dropped: false })).toEqual({
      replyToId: null,
      deal: K2,
    });
    expect(outgoingDeal({ reply: null, filter: K2, dropped: true })).toEqual({
      replyToId: null,
      deal: null,
    });
    expect(outgoingDeal({ reply: { id: "m-1" }, filter: null, dropped: false })).toEqual({
      replyToId: "m-1",
      deal: null,
    });
  });

  it("tagging later: only the assignee or a supervisor, only a deal-less person's message", () => {
    const can = () => true;
    const loose = chatMessageSchema.parse(looseText);
    const conv = { assignedAgentId: ME, status: "ACTIVE" as const, mergedIntoId: null };
    expect(mayTagMessage(conv, loose, ME, can)).toBe(true);
    const onlyUpdate = (code: string) => code === "chat-conversations:UPDATE";
    expect(mayTagMessage({ ...conv, assignedAgentId: "someone" }, loose, ME, onlyUpdate)).toBe(
      false,
    );
    expect(mayTagMessage(conv, chatMessageSchema.parse(taggedText), ME, can)).toBe(false);
    expect(mayTagMessage(conv, chatMessageSchema.parse(quoteCard), ME, can)).toBe(false);
  });
});

describe("chat by deal — an order is said once", () => {
  const openOrder = (id: string, number: string) => ({
    id,
    number,
    status: "PARTIALLY_FULFILLED",
    amount: 96_800_000,
    currency: "VND",
  });
  const withOrders = (...orders: unknown[]) => ({
    [`/chat/customers/${CUSTOMER_ID}/overview`]: () => ({ ...overview, orders }),
  });

  it("an open order inside a deal is left to the deal; the others keep a block of their own", async () => {
    renderThread({
      get: withOrders(openOrder("o-0034", "SO-0034"), openOrder("o-0050", "SO-0050")),
    });
    const others = await screen.findByRole("region", { name: "Đơn khác đang mở" });
    expect(within(others).getByRole("link", { name: "SO-0050" })).toBeInTheDocument();
    expect(within(others).queryByText("SO-0034")).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: L.dossier })).getByRole("link", {
        name: "SO-0034",
      }),
    ).toBeInTheDocument();
  });

  it("every open order is in a deal → no block, and no 'Không có đơn đang mở' either", async () => {
    renderThread({ get: withOrders(openOrder("o-0034", "SO-0034")) });
    expect(await screen.findByRole("region", { name: L.dossier })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Khách hàng demo" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /đang mở/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Không có đơn đang mở.")).not.toBeInTheDocument();
  });
});

describe("chat by deal — thread", () => {
  it("two deals: one chip each between 'Tất cả' and 'Thiết kế', no dropdown; every tagged card shows its tag", async () => {
    renderThread();
    const row = await filterRow();
    const chips = within(row)
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(chips).toEqual(["Tất cả3", "QT-0012 · SO-00341", "QT-00191", "Thiết kế0"]);
    expect(within(row).queryByRole("button", { name: L.pickDeal })).not.toBeInTheDocument();
    // The quote card: its number in the body and its deal tag in the head
    const card = (await screen.findByText(taggedText.body))
      .closest("ol")
      ?.querySelector("[data-seq='1']");
    expect(within(card as HTMLElement).getAllByText("QT-0019")).toHaveLength(2);
    // The deal-less message carries no tag
    const loose = screen.getByText(looseText.body).closest("li") as HTMLElement;
    expect(within(loose).queryByText(/QT-/)).not.toBeInTheDocument();
  });

  it("four deals: a single dropdown, each item its numbers and short status", async () => {
    renderThread({
      deals: [
        fullDeal,
        quoteDeal,
        dossier("q-a"),
        dossier("q-b", { quote: { id: "q-b", number: "Q-B", status: "DRAFT" } }),
      ],
    });
    const row = await filterRow();
    expect(within(row).queryByRole("button", { name: /QT-0019/ })).not.toBeInTheDocument();
    await userEvent.click(within(row).getByRole("button", { name: L.pickDeal }));
    const list = await screen.findByRole("list", { name: L.deals });
    const items = within(list)
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(items).toContain("QT-0019Đã gửi");
    expect(items).toContain("Q-BNháp");
    await userEvent.click(within(list).getByRole("button", { name: /QT-0019/ }));
    expect(await within(row).findByRole("button", { name: L.filterOn("QT-0019") })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("a deal chip reads the thread through that deal (`?deal=`); a deal-less message is under 'Tất cả' only", async () => {
    const api = renderThread();
    expect(await screen.findByText(looseText.body)).toBeInTheDocument();
    await userEvent.click(within(await filterRow()).getByRole("button", { name: /^QT-0012/ }));
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        `${BASE}/messages`,
        expect.objectContaining({ params: expect.objectContaining({ deal: K1 }) }),
      ),
    );
    expect(await screen.findByText(taggedText.body)).toBeInTheDocument();
    expect(screen.queryByText(looseText.body)).not.toBeInTheDocument();
  });

  it("'Trả lời' quotes the message: the chip names its deal and the send carries replyToId", async () => {
    const api = renderThread();
    const tagged = (await screen.findByText(taggedText.body)).closest("li");
    await userEvent.click(
      within(tagged ?? document.body).getByRole("button", { name: L.replyAria("Lê Thu Hà") }),
    );
    expect(await screen.findByRole("button", { name: L.dropReply })).toBeInTheDocument();
    const chip = screen.getByRole("button", { name: L.dropReply }).parentElement;
    expect(chip).toHaveTextContent("QT-0012 · SO-0034");
    await send("Dạ vâng ạ");
    await waitFor(() => expect(sentBodies(api)).toHaveLength(1));
    expect(sentBodies(api)[0]).toEqual({
      text: "Dạ vâng ạ",
      clientMessageId: expect.any(String),
      replyToId: taggedText.id,
    });
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: L.dropReply })).not.toBeInTheDocument(),
    );
  });

  it("under a deal filter the composer shows 'Gắn: <deal> ×'; × sends this one without a deal, the next one has it again", async () => {
    const api = renderThread();
    await userEvent.click(within(await filterRow()).getByRole("button", { name: /^QT-0019/ }));
    const drop = await screen.findByRole("button", { name: L.dropAttach });
    expect(drop.parentElement).toHaveTextContent(`${L.attach}QT-0019`);
    await send("Một");
    await waitFor(() => expect(sentBodies(api)).toHaveLength(1));
    expect(sentBodies(api)[0]).toMatchObject({ text: "Một", deal: K2 });
    await userEvent.click(await screen.findByRole("button", { name: L.dropAttach }));
    expect(screen.queryByRole("button", { name: L.dropAttach })).not.toBeInTheDocument();
    await send("Hai");
    await waitFor(() => expect(sentBodies(api)).toHaveLength(2));
    expect(sentBodies(api)[1]).not.toHaveProperty("deal");
    expect(await screen.findByRole("button", { name: L.dropAttach })).toBeInTheDocument();
  });

  it("a send refused because its deal is gone keeps the text, drops the tag, and one click resends it untagged", async () => {
    const api = renderThread({
      postMessage: (_params, body) => {
        if ((body as { deal?: string }).deal) throw apiError(404, "CHAT_DEAL_NOT_FOUND");
        return { ...looseText, id: "m-new", seq: 4 };
      },
    });
    await userEvent.click(within(await filterRow()).getByRole("button", { name: /^QT-0019/ }));
    await screen.findByRole("button", { name: L.dropAttach });
    await send("Giữ tin");
    expect(await screen.findByText(L.dealGone)).toBeInTheDocument();
    expect(screen.getByLabelText("Tin nhắn cho khách")).toHaveValue("Giữ tin");
    expect(screen.queryByRole("button", { name: L.dropAttach })).not.toBeInTheDocument();
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => expect(sentBodies(api)).toHaveLength(2));
    const [first, second] = sentBodies(api) as { clientMessageId: string }[];
    expect(second).toMatchObject({ text: "Giữ tin" });
    expect(second).not.toHaveProperty("deal");
    expect(second?.clientMessageId).not.toBe(first?.clientMessageId);
    await waitFor(() => expect(screen.getByLabelText("Tin nhắn cho khách")).toHaveValue(""));
  });

  it("a reply whose quoted message is gone keeps the text, drops the quote, and one click resends it as a plain message", async () => {
    const api = renderThread({
      postMessage: (_params, body) => {
        if ((body as { replyToId?: string }).replyToId)
          throw apiError(404, "CHAT_MESSAGE_NOT_FOUND");
        return { ...looseText, id: "m-new", seq: 4 };
      },
    });
    const tagged = (await screen.findByText(taggedText.body)).closest("li");
    await userEvent.click(
      within(tagged ?? document.body).getByRole("button", { name: L.replyAria("Lê Thu Hà") }),
    );
    await screen.findByRole("button", { name: L.dropReply });
    await send("Vẫn gửi");
    expect(await screen.findByText(L.replyGone)).toBeInTheDocument();
    expect(screen.getByLabelText("Tin nhắn cho khách")).toHaveValue("Vẫn gửi");
    expect(screen.queryByRole("button", { name: L.dropReply })).not.toBeInTheDocument();
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => expect(sentBodies(api)).toHaveLength(2));
    const [first, second] = sentBodies(api) as { clientMessageId: string }[];
    expect(second).toMatchObject({ text: "Vẫn gửi" });
    expect(second).not.toHaveProperty("replyToId");
    expect(second?.clientMessageId).not.toBe(first?.clientMessageId);
    await waitFor(() => expect(screen.getByLabelText("Tin nhắn cho khách")).toHaveValue(""));
  });

  it("the conversation is marked read only while 'Tất cả' shows every message, never under a deal filter", async () => {
    const shown = { unread: 0, lastSeq: 3 };
    const api = renderThread({
      get: { [BASE]: () => ({ ...conversation, assignedAgentId: ME, ...shown }) },
      post: { [`${BASE}/read`]: () => null },
    });
    const reads = () => api.post.mock.calls.filter(([url]) => url === `${BASE}/read`);
    await userEvent.click(within(await filterRow()).getByRole("button", { name: /^QT-0019/ }));
    await screen.findByRole("button", { name: L.dropAttach });
    // A message arrives while the filter is on: the conversation now has unread messages it may hide
    Object.assign(shown, { unread: 2, lastSeq: 5 });
    await send("Một");
    await waitFor(() =>
      expect(api.get.mock.calls.filter(([url]) => url === BASE).length).toBeGreaterThan(1),
    );
    expect(reads()).toHaveLength(0);
    await userEvent.click(within(await filterRow()).getByRole("button", { name: /^Tất cả/ }));
    await waitFor(() => expect(reads()).toHaveLength(1));
    expect(reads()[0]?.[1]).toMatchObject({ seq: 5 });
  });

  it("'Gắn vào deal' on a message already tagged (409) hides the action and reads the thread again, no error", async () => {
    const api = renderThread({
      post: {
        [`${BASE}/messages/m-loose/deal`]: () => {
          throw apiError(409, "CHAT_MESSAGE_ALREADY_TAGGED");
        },
      },
    });
    const loose = (await screen.findByText(looseText.body)).closest("li") as HTMLElement;
    const before = api.get.mock.calls.filter(([url]) => url === `${BASE}/messages`).length;
    await userEvent.click(within(loose).getByRole("button", { name: L.tag }));
    const options = await screen.findByRole("list", { name: L.tag });
    await userEvent.click(within(options).getByRole("button", { name: "QT-0019" }));
    await waitFor(() =>
      expect(within(loose).queryByRole("button", { name: L.tag })).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(
        api.get.mock.calls.filter(([url]) => url === `${BASE}/messages`).length,
      ).toBeGreaterThan(before),
    );
    expect(screen.queryByText("Tin đã được gắn giao dịch khác.")).not.toBeInTheDocument();
  });

  it("'Gắn vào deal' on a deal-less message picks a deal and adds only the label", async () => {
    const api = renderThread();
    const loose = (await screen.findByText(looseText.body)).closest("li");
    expect(
      within(screen.getByText(taggedText.body).closest("li") ?? document.body).queryByRole(
        "button",
        { name: L.tag },
      ),
    ).not.toBeInTheDocument();
    await userEvent.click(within(loose ?? document.body).getByRole("button", { name: L.tag }));
    const options = await screen.findByRole("list", { name: L.tag });
    expect(
      within(options)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["QT-0012 · SO-0034", "QT-0019", L.design]);
    await userEvent.click(within(options).getByRole("button", { name: "QT-0019" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${BASE}/messages/m-loose/deal`, { deal: K2 }),
    );
  });

  it("a colleague who does not steer the conversation gets no 'Gắn vào deal'", async () => {
    renderThread({ over: { assignedAgentId: "someone-else" } });
    await screen.findByText(looseText.body);
    expect(screen.queryByRole("button", { name: L.tag })).not.toBeInTheDocument();
  });

  it("a project's conversation: each document once — revision, supplement, amendment in their deal; requests below", async () => {
    const quote = (id: string, number: string, extra: Record<string, unknown> = {}) => ({
      quote: {
        id,
        number,
        status: "SENT",
        kind: "STANDARD",
        revision: 1,
        revising: false,
        ...extra,
      },
    });
    renderThread({
      over: { project: { id: "p1", name: "Bao bì Tết" } },
      get: {
        "/chat/projects/p1/dossier": () => ({
          project: { id: "p1", name: "Bao bì Tết", status: "ACTIVE" },
          requests: [
            {
              id: "r1",
              status: "OPEN",
              deliveryAddressLabel: "Kho Bình Dương",
              lineCount: 3,
              approvedCount: 2,
            },
          ],
          quotes: [
            quote(K1, "QT-0012", { status: "CONVERTED" }),
            quote(K2, "QT-0019", { revising: true, revisionCause: "CUSTOMER_CHANGES" }),
            quote("q-bs1", "QT-0012-BS1", { kind: "SUPPLEMENT", baseNumber: "QT-0012" }),
            quote("q-other", "QT-0099"),
          ],
          orders: [
            {
              id: "o-0034",
              number: "SO-0034",
              status: "PARTIALLY_FULFILLED",
              total: 96_800_000,
              currency: "VND",
              amendments: [{ supplementNumber: "QT-0012-BS1", appliedAt: "2026-12-01T00:00:00Z" }],
            },
          ],
        }),
      },
    });
    const deals = await screen.findByRole("region", { name: L.dossier });
    const block = (name: string) =>
      within(deals).getByRole("button", { name: L.filterOn(name) }).parentElement as HTMLElement;
    const first = block("QT-0012 · SO-0034");
    expect(await within(first).findByRole("link", { name: "QT-0012-BS1" })).toHaveAttribute(
      "href",
      "/admin/quotes/q-bs1",
    );
    expect(within(first).getByText(CHAT_PROJECT_LABELS.supplement("QT-0012"))).toBeInTheDocument();
    expect(within(first).getByText(CHAT_PROJECT_LABELS.amended("QT-0012-BS1"))).toBeInTheDocument();
    expect(
      within(block("QT-0019")).getByText(CHAT_PROJECT_LABELS.customerChanges),
    ).toBeInTheDocument();
    const project = screen.getByRole("region", { name: CHAT_PROJECT_LABELS.dossier });
    expect(within(project).getByText("Kho Bình Dương · 2/3")).toBeInTheDocument();
    expect(within(project).getByRole("link", { name: "QT-0099" })).toBeInTheDocument();
    for (const number of ["QT-0012", "QT-0019", "QT-0012-BS1", "SO-0034"])
      expect(within(project).queryByRole("link", { name: number })).not.toBeInTheDocument();
    expect(within(project).queryByText(CHAT_PROJECT_LABELS.orders)).not.toBeInTheDocument();
  });

  it("the dossier groups by deal: quote, order, contract, installments bar, shipping, invoice; the head filters", async () => {
    renderThread();
    const pane = await screen.findByRole("region", { name: L.dossier });
    expect(within(pane).getByText(L.dealCount(2))).toBeInTheDocument();
    const head = within(pane).getByRole("button", { name: L.filterOn("QT-0012 · SO-0034") });
    const block = head.parentElement as HTMLElement;
    expect(within(block).getByRole("link", { name: "QT-0012" })).toHaveAttribute(
      "href",
      `/admin/quotes/${K1}`,
    );
    expect(within(block).getByRole("link", { name: "SO-0034" })).toHaveAttribute(
      "href",
      "/admin/orders/o-0034",
    );
    expect(within(block).getByText("HD-0021")).toBeInTheDocument();
    expect(within(block).getByText(L.installments(2, 3))).toBeInTheDocument();
    expect(within(block).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    expect(within(block).getByText("SH-0007")).toBeInTheDocument();
    expect(within(block).getByText("C26TAA-0000123")).toBeInTheDocument();
    const other = within(pane).getByRole("button", { name: L.filterOn("QT-0019") })
      .parentElement as HTMLElement;
    expect(within(other).getByText(L.noOrder)).toBeInTheDocument();
    await userEvent.click(head);
    expect(head).toHaveAttribute("aria-pressed", "true");
    expect(within(await filterRow()).getByRole("button", { name: /^QT-0012/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
