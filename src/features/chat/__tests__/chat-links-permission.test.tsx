import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import {
  CONVERSATION_ID,
  CUSTOMER_ID,
  conversation,
  overview,
  quoteRequestCard,
} from "../__fixtures__/chat";
import { ContextPane } from "../components/context/ContextPane";
import { DocumentCardBody } from "../components/DocumentCardBody";
import { QuoteRequestCardBody } from "../components/QuoteRequestCardBody";
import { chatCardSchema, chatConversationSchema, chatMessageSchema } from "../schemas";

import type { PermissionCode } from "@/lib/auth";
import type { TestRole } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

// Composer drafts live in localStorage (D12.4): never carry one into the next test
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const quoteCard = chatCardSchema.parse({
  kind: "QUOTE",
  state: "ACTED",
  payload: {
    quoteId: "q-1",
    number: "QT-1",
    status: "CONVERTED",
    convertedOrderId: "o-1",
    convertedOrderNumber: "SO-1",
  },
});
const contractCard = chatCardSchema.parse({
  kind: "CONTRACT",
  state: "OPEN",
  payload: { number: "HD-1", status: "SENT", orderId: "o-1" },
});

function renderAs(role: TestRole, ui: React.ReactElement, extra: readonly PermissionCode[] = []) {
  mockApi(
    role,
    { get: { [`/chat/customers/${CUSTOMER_ID}/overview`]: () => overview } },
    { extra },
  );
  renderScreen(ui, role);
}

// SALES_STAFF and SALES_MANAGER: sales-quotes + sales-orders VIEW_PAGE. PRODUCTION_COORDINATOR: neither page.
describe("AUTH-8 — document links only for a viewer who can open the page", () => {
  it("Sale: quote card links the quote and the order it became; contract card links the contract", async () => {
    renderAs(
      "SALES_STAFF",
      <>
        <DocumentCardBody card={quoteCard} />
        <DocumentCardBody card={contractCard} />
      </>,
    );
    expect(await screen.findByRole("link", { name: "Mở báo giá" })).toHaveAttribute(
      "href",
      "/admin/quotes/q-1",
    );
    expect(screen.getByRole("link", { name: "Mở đơn SO-1" })).toHaveAttribute(
      "href",
      "/admin/orders/o-1",
    );
    expect(screen.getByRole("link", { name: "Mở hợp đồng" })).toBeInTheDocument();
  });

  it("AUTH-4: a Sales Manager opens the quote and the order it became (BE V20261227000400)", async () => {
    renderAs("SALES_MANAGER", <DocumentCardBody card={quoteCard} />);
    expect(await screen.findByRole("link", { name: "Mở báo giá" })).toHaveAttribute(
      "href",
      "/admin/quotes/q-1",
    );
    expect(screen.getByRole("link", { name: "Mở đơn SO-1" })).toHaveAttribute(
      "href",
      "/admin/orders/o-1",
    );
  });

  it("no quote / order page: no links, the order number stays as plain text", async () => {
    renderAs(
      "PRODUCTION_COORDINATOR",
      <>
        <DocumentCardBody card={quoteCard} />
        <DocumentCardBody card={contractCard} />
      </>,
    );
    expect(await screen.findByText("Đã lên đơn SO-1")).toBeInTheDocument();
    expect(screen.getByText("QT-1")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("quote request card: the quote number is plain text without the quote page", async () => {
    const message = chatMessageSchema.parse(quoteRequestCard([]));
    const card = chatCardSchema.parse({
      ...message.card,
      payload: { ...message.card?.payload, quoteId: "q-1", quoteNumber: "QT-1" },
    });
    renderAs(
      "PRODUCTION_COORDINATOR",
      <QuoteRequestCardBody
        message={message}
        card={card}
        quoteGate={{ allowed: false, hint: null }}
      />,
    );
    expect(await screen.findByText("Báo giá QT-1")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("quote request card: the pricing request it became opens its page for Sales, plain text without the page", async () => {
    const message = chatMessageSchema.parse(quoteRequestCard([]));
    const card = chatCardSchema.parse({
      ...message.card,
      payload: {
        ...message.card?.payload,
        pricingRequestId: "pr-7",
        pricingRequestNumber: "YCG-0007",
      },
    });
    const body = (
      <QuoteRequestCardBody
        message={message}
        card={card}
        quoteGate={{ allowed: false, hint: null }}
      />
    );
    renderAs("SALES_STAFF", body);
    expect(await screen.findByRole("link", { name: "Yêu cầu xin giá YCG-0007" })).toHaveAttribute(
      "href",
      "/admin/sales/pricing-requests/pr-7",
    );
    cleanup();
    renderAs("WAREHOUSE_MANAGER", body);
    expect(await screen.findByText("Yêu cầu xin giá YCG-0007")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("customer panel: the name opens the customer, 'Xem tất cả' their orders; a tax code is not repeated as the code", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [`/chat/customers/${CUSTOMER_ID}/overview`]: () => ({
          ...overview,
          code: "0399990001",
          taxCode: "0399990001",
        }),
      },
    });
    renderScreen(
      <ContextPane
        conversation={chatConversationSchema.parse(conversation)}
        canSend={false}
        canAttach={false}
        onAttach={() => undefined}
      />,
      "SALES_STAFF",
    );
    expect(await screen.findByRole("link", { name: "Khách hàng demo" })).toHaveAttribute(
      "href",
      `/admin/customers/${CUSTOMER_ID}`,
    );
    expect(screen.getByRole("link", { name: "Xem tất cả" })).toHaveAttribute(
      "href",
      `/admin/customers/${CUSTOMER_ID}?tab=orders`,
    );
    expect(screen.getByText("MST 0399990001")).toBeInTheDocument();
    expect(screen.queryByText("Mã khách")).not.toBeInTheDocument();
  });

  it("customer panel: context documents link per page permission", async () => {
    const withContexts = chatConversationSchema.parse({
      ...conversation,
      id: CONVERSATION_ID,
      contexts: [
        { id: "ctx-q", kind: "QUOTE", refId: "q-1", label: "QT-1" },
        { id: "ctx-o", kind: "ORDER", refId: "o-1", label: "SO-1" },
      ],
    });
    renderAs(
      "PRODUCTION_COORDINATOR",
      <ContextPane
        conversation={withContexts}
        canSend={false}
        canAttach={false}
        onAttach={() => undefined}
      />,
    );
    expect(await screen.findByText("Báo giá QT-1")).toBeInTheDocument();
    expect(screen.getByText("Đơn hàng SO-1")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("customer panel (kltn-docs 13 Q12): a variant names its SKU and opens its page with the product view", async () => {
    const withVariant = chatConversationSchema.parse({
      ...conversation,
      contexts: [
        {
          id: "ctx-v",
          kind: "VARIANT",
          refId: "v-1",
          label: "Ly giấy · 12oz",
          productId: "p-1",
          sku: "LY-12OZ",
        },
        { id: "ctx-p", kind: "PRODUCT", refId: "p-2", label: "Hộp giấy" },
      ],
    });
    renderAs(
      "SALES_STAFF",
      <ContextPane
        conversation={withVariant}
        canSend={false}
        canAttach={false}
        onAttach={() => undefined}
      />,
      ["product-products:VIEW_PAGE"],
    );
    expect(
      await screen.findByRole("link", { name: "Quy cách Ly giấy · 12oz (LY-12OZ)" }),
    ).toHaveAttribute("href", "/admin/variants/v-1");
    expect(screen.getByRole("link", { name: "Sản phẩm Hộp giấy" })).toHaveAttribute(
      "href",
      "/admin/products/p-2",
    );
  });

  it("customer panel: without the product page, the variant stays plain text with its SKU", async () => {
    const withVariant = chatConversationSchema.parse({
      ...conversation,
      contexts: [
        {
          id: "ctx-v",
          kind: "VARIANT",
          refId: "v-1",
          label: "Ly giấy · 12oz",
          productId: "p-1",
          sku: "LY-12OZ",
        },
      ],
    });
    renderAs(
      "SALES_STAFF",
      <ContextPane
        conversation={withVariant}
        canSend={false}
        canAttach={false}
        onAttach={() => undefined}
      />,
    );
    expect(await screen.findByText("Quy cách Ly giấy · 12oz (LY-12OZ)")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("customer panel: a Sale gets both links", async () => {
    const withContexts = chatConversationSchema.parse({
      ...conversation,
      contexts: [
        { id: "ctx-q", kind: "QUOTE", refId: "q-1", label: "QT-1" },
        { id: "ctx-o", kind: "ORDER", refId: "o-1", label: "SO-1" },
      ],
    });
    renderAs(
      "SALES_STAFF",
      <ContextPane
        conversation={withContexts}
        canSend={false}
        canAttach={false}
        onAttach={() => undefined}
      />,
    );
    expect(await screen.findByRole("link", { name: "Báo giá QT-1" })).toHaveAttribute(
      "href",
      "/admin/quotes/q-1",
    );
    expect(screen.getByRole("link", { name: "Đơn hàng SO-1" })).toHaveAttribute(
      "href",
      "/admin/orders/o-1",
    );
  });
});

// SALES_STAFF holds sales-pricing-requests:CREATE; ORDER_COORDINATOR reads quotes but does not.
describe("AUTH-2 — 'Chốt yêu cầu' on a quote request card needs sales-pricing-requests:CREATE", () => {
  const offered = () => {
    const message = chatMessageSchema.parse(quoteRequestCard(["CONFIRM_REQUEST"]));
    const card = message.card;
    if (!card) throw new Error("fixture has no card");
    return { message, card };
  };

  it("with pricing request CREATE: the button is there", async () => {
    const { message, card } = offered();
    renderAs(
      "SALES_STAFF",
      <QuoteRequestCardBody
        message={message}
        card={card}
        quoteGate={{ allowed: true, hint: null }}
      />,
    );
    expect(await screen.findByRole("button", { name: /^Chốt yêu cầu$/ })).toBeEnabled();
  });

  it("without pricing request CREATE: no button even though the card offers the action", async () => {
    const { message, card } = offered();
    // Order coordinator: reads quotes (the quote card's link proves its permissions have loaded), cannot create one.
    renderAs(
      "ORDER_COORDINATOR",
      <>
        <QuoteRequestCardBody
          message={message}
          card={card}
          quoteGate={{ allowed: true, hint: null }}
        />
        <DocumentCardBody card={quoteCard} />
      </>,
    );
    expect(await screen.findByRole("link", { name: "Mở báo giá" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Chốt yêu cầu$/ })).not.toBeInTheDocument();
  });
});
