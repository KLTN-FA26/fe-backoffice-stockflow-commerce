import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS } from "@/constants";
import { PRODUCTION_MAIL } from "@/constants/production";

import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";

import { bePage, PRODUCTION_ACTORS, productionOrder } from "../__fixtures__/production-order";
import { sampleRounds } from "../__fixtures__/sample-rounds";
import { ProductionOrderDetail } from "../components/ProductionOrderDetail";

import type { ProductionOrder, ProductionOrderDispatch } from "../types";

const L = PRODUCTION_LABELS.dispatch;
function setup(
  status: ProductionOrder["status"],
  items: ProductionOrderDispatch["messages"]["items"],
) {
  const order = productionOrder({ status, sentAt: "2026-11-20T03:00:00Z" });
  const path = `/production-orders/${order.id}`;
  mockProductionApi(PRODUCTION_ACTORS.coordinator, {
    get: {
      [path]: () => order,
      [`${path}/dispatch`]: () => ({ channel: "EMAIL", messages: bePage(items) }),
      [`${path}/sample-rounds`]: () => sampleRounds({ rounds: [] }),
      "/delay-alerts": () => bePage([]),
      [`/orders/${order.salesOrderId}/delivery-batches`]: () => ({
        orderId: order.salesOrderId,
        batches: [],
      }),
    },
  });
  renderProductionScreen(<ProductionOrderDetail id={order.id} />);
}
const attempt = (message: string, attemptNumber: number, generation = 0, status = "FAILED") => ({
  message,
  attemptNumber,
  generation,
  status,
});
afterEach(() => vi.restoreAllMocks());

describe("production mail banners", () => {
  it.each(["ACCEPTED", "IN_PRODUCTION"] as const)(
    "%s: order-mail failure appears only as a neutral dispatch note",
    async (status) => {
      setup(status, [attempt(PRODUCTION_MAIL.sent, 5)]);
      const tab = await screen.findByRole("tab", { name: PRODUCTION_LABELS.detail.tabs.dispatch });
      expect(screen.queryByText(L.mailFailed)).toBeNull();
      await userEvent.click(tab);
      const section = screen.getByRole("region", { name: L.title });
      expect(within(section).getByText(L.lastOrderMailFailed)).toBeVisible();
      expect(within(section).getByRole("button", { name: L.resend })).toBeVisible();
    },
  );
  it.each([1, 4])("SENT failure %i: automatic retry, no resend", async (n) => {
    setup("SENT", [attempt(PRODUCTION_MAIL.sent, n)]);
    expect(await screen.findByText(L.mailRetrying)).toBeVisible();
    expect(screen.queryByText(L.mailFailed)).toBeNull();
    await userEvent.click(
      screen.getByRole("tab", { name: PRODUCTION_LABELS.detail.tabs.dispatch }),
    );
    expect(screen.queryByRole("button", { name: L.resend })).toBeNull();
  });
  it("SENT 5th failure: error banner and resend in the dispatch tab", async () => {
    setup("SENT", [attempt(PRODUCTION_MAIL.sent, 5)]);
    expect(await screen.findByText(L.mailFailed)).toBeVisible();
    expect(screen.queryByText(L.mailRetrying)).toBeNull();
    await userEvent.click(
      screen.getByRole("tab", { name: PRODUCTION_LABELS.detail.tabs.dispatch }),
    );
    expect(screen.getByRole("button", { name: L.resend })).toBeVisible();
  });
  it("SENT 2nd failure BE marked gaveUp: final error, not retrying", async () => {
    setup("SENT", [{ ...attempt(PRODUCTION_MAIL.sent, 2), gaveUp: true }]);
    expect(await screen.findByText(L.mailFailed)).toBeVisible();
    expect(screen.queryByText(L.mailRetrying)).toBeNull();
  });
  it("sample failure remains visible despite successful order generation 9", async () => {
    setup("IN_PRODUCTION", [
      attempt(PRODUCTION_MAIL.sent, 5, 9, "SENT"),
      attempt(PRODUCTION_MAIL.sampleApproved, 5),
    ]);
    expect(await screen.findByText(L.sampleApprovalMailFailed)).toBeVisible();
  });
  it("old order retry does not block resending an exhausted sample-approval mail", async () => {
    setup("IN_PRODUCTION", [
      attempt(PRODUCTION_MAIL.sent, 1, 9),
      attempt(PRODUCTION_MAIL.sampleApproved, 5),
    ]);
    expect(await screen.findByText(L.sampleApprovalMailFailed)).toBeVisible();
    await userEvent.click(
      screen.getByRole("tab", { name: PRODUCTION_LABELS.detail.tabs.dispatch }),
    );
    expect(screen.getByRole("button", { name: L.resend })).toBeVisible();
  });
});
