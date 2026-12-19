import { mockApi, renderScreen } from "@/test/api-screen";
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ChatCardView } from "../components/ChatCardView";
import { chatMessageSchema } from "../schemas";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

function show(kind: string, state: string, payload: Record<string, unknown>) {
  mockApi("SALES_STAFF", {});
  const message = chatMessageSchema.parse({
    id: "m",
    conversationId: "c",
    seq: 1,
    kind: "CARD",
    visibility: "CUSTOMER",
    senderType: "SYSTEM",
    sentAt: "2026-12-04T00:00:00Z",
    card: { kind, state, payload },
  });
  renderScreen(
    <ChatCardView message={message} quoteGate={{ allowed: false, hint: null }} />,
    "SALES_STAFF",
  );
}

describe("final backend chat cards", () => {
  it("shows goods travelling back and the decision deadline", async () => {
    show("DELIVERY_FAILURE", "OPEN", {
      caseId: "case",
      orderId: "o",
      orderNumber: "SO-1",
      status: "OPEN",
      awaitingReceipt: true,
      dueAt: "2026-12-10T00:00:00Z",
    });
    expect(await screen.findByText("Hàng đang trên đường về kho")).toBeVisible();
    expect(screen.getByText(/Cần quyết định trước/)).toBeVisible();
  });
  it("links a pending merge request to its quote and offers no create quote action", async () => {
    show("QUOTE_REQUEST", "OPEN", {
      scope: "PROJECT",
      merge: { state: "PENDING", quoteId: "q", quoteNumber: "QT-1" },
    });
    expect(await screen.findByRole("link", { name: "Xem QT-1" })).toHaveAttribute(
      "href",
      "/admin/quotes/q",
    );
    expect(screen.queryByRole("button", { name: /Chốt yêu cầu/ })).not.toBeInTheDocument();
  });
  it("CLOSED CSAT never offers a rating button", () => {
    show("CSAT", "CLOSED", {});
    expect(screen.queryByRole("button", { name: /đánh giá|chấm|rate/i })).not.toBeInTheDocument();
  });
});
