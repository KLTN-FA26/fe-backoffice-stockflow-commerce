import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { ChatCardView } from "../components/ChatCardView";
import { chatMessageSchema } from "../schemas";

afterEach(() => vi.restoreAllMocks());

const card = (kind: string, state: string, payload: Record<string, unknown>, body = "Thẻ") =>
  chatMessageSchema.parse({
    id: `m-${kind}`,
    conversationId: "c-1",
    seq: 1,
    kind: "CARD",
    visibility: "CUSTOMER",
    senderType: "SYSTEM",
    body,
    sentAt: "2026-12-03T01:00:00Z",
    card: { kind, state, payload },
  });

const gate = { allowed: false, hint: null };

function show(message: ReturnType<typeof card>) {
  mockApi("SALES_STAFF", {});
  renderScreen(<ChatCardView message={message} quoteGate={gate} />, "SALES_STAFF");
}

describe("after-sales cards (D11) — read-only, words not codes", () => {
  it("cancellation request: status, reason, retained fee, link to the request on the order", async () => {
    show(
      card("CANCELLATION_REQUEST", "OPEN", {
        requestId: "r-1",
        orderId: "o-1",
        orderNumber: "SO-1",
        status: "PENDING",
        reasonCode: "CUSTOMER_REQUEST",
        retainedAmount: 500000,
        currency: "VND",
      }),
    );
    expect(await screen.findByText("Yêu cầu huỷ đơn")).toBeInTheDocument();
    expect(screen.getByText("Chờ duyệt · Khách yêu cầu")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Mở yêu cầu huỷ" })).toHaveAttribute(
      "href",
      "/admin/orders/o-1#cancellation-request",
    );
    expect(screen.queryByText("PENDING")).not.toBeInTheDocument();
  });

  it("return request: lines with approved cartons; a catalogue SKU falls back to its code", async () => {
    show(
      card("RETURN_REQUEST", "OPEN", {
        returnRequestId: "rr-1",
        rmaNumber: "RMA-1",
        orderId: "o-1",
        orderNumber: "SO-1",
        status: "AWAITING_RETURN",
        lines: [{ sku: "LY-12OZ", productName: null, requestedQuantity: 3, approvedQuantity: 2 }],
        currency: "VND",
      }),
    );
    expect(await screen.findByText("LY-12OZ")).toBeInTheDocument();
    expect(screen.getByText("2/3 thùng được duyệt")).toBeInTheDocument();
  });

  it("delivery failure: decision words, the fee, the shipment linked by id (codes stay null)", async () => {
    show(
      card("DELIVERY_FAILURE", "OPEN", {
        caseId: "k-1",
        orderId: "o-1",
        orderNumber: "SO-1",
        shipmentId: "sh-1",
        shipmentCode: null,
        status: "REDELIVERY",
        redeliveryMode: "WITH_BATCH",
        travelsWithBatchSeq: 2,
        feeGross: 1650000,
        currency: "VND",
      }),
    );
    expect(await screen.findByText("Sẽ giao lại · Đi cùng đợt 2")).toBeInTheDocument();
    expect(screen.getByText("Phí chuyến hỏng")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Mở giao hàng của đơn" })).toHaveAttribute(
      "href",
      "/admin/orders/o-1#delivery-failures",
    );
  });

  it("production progress: the current stage named, cartons arrived, no workshop", async () => {
    show(
      card("PRODUCTION_PROGRESS", "OPEN", {
        productionOrderId: "p-1",
        orderId: "o-1",
        orderNumber: "SO-1",
        batchSeq: 2,
        stage: "PRINTING",
        cartonsOrdered: 40,
        cartonsReceived: 0,
      }),
    );
    expect(await screen.findByText("Đợt 2 · đơn SO-1")).toBeInTheDocument();
    expect(screen.getAllByText("Đang in").length).toBeGreaterThan(0);
    expect(screen.getByText("0/40 thùng đã về")).toBeInTheDocument();
  });

  it("an unknown payload falls back to the card's text", async () => {
    show(card("DELIVERY_FAILURE", "OPEN", { something: "new" }, "Giao không thành công: đơn SO-9"));
    expect(await screen.findByText("Giao không thành công: đơn SO-9")).toBeInTheDocument();
  });
});
