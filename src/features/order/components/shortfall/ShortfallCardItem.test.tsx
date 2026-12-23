/** Lối "Lập đơn sản xuất giao bù" trên thẻ giao thiếu (docs 17 §4.16): chỉ người lập được đơn, chỉ khi còn phải lập. */
import { cleanup, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ORDER_PERMISSIONS, PRODUCTION_ORDER_PERMISSIONS, SHORTFALL_LABELS } from "@/constants";
import { MAKE_UP_DRAW_UP_LABELS } from "@/constants/labels-workshop";

import { orderStillDelivers } from "../../shortfall-card-lifecycle";
import { shortfallCardSchema } from "../../shortfall-card-schemas";
import { ShortfallCardItem } from "./ShortfallCardItem";

import type { PermissionCode } from "@/lib/auth";
import type { ShortfallCard } from "../../shortfall-card-schemas";

const executed = shortfallCardSchema.parse({
  cardId: "card-1",
  code: "GT-0001",
  orderId: "o-1",
  orderNumber: "SO-1",
  shipmentId: "s-1",
  deliveryBatchSeq: 1,
  status: "EXECUTED",
  missingCartons: 3,
  thresholdPercent: 2,
  thresholdCartons: 2,
  aboveThreshold: true,
  legacyContract: false,
  lines: [],
  options: [],
  choice: "MAKE_UP_SEPARATE",
  choiceSource: "SALES",
  executedAt: "2026-12-20T03:00:00Z",
  version: 3,
});

const COORDINATOR: PermissionCode[] = [ORDER_PERMISSIONS.read, PRODUCTION_ORDER_PERMISSIONS.create];
const show = (card: ShortfallCard, codes: PermissionCode[], stillDelivers = true) => {
  render(
    <ul>
      <ShortfallCardItem
        card={card}
        stillDelivers={stillDelivers}
        can={(code) => codes.includes(code)}
      />
    </ul>,
  );
  return screen.queryByRole("link", { name: MAKE_UP_DRAW_UP_LABELS.open });
};

describe("ShortfallCardItem — lập đơn sản xuất giao bù", () => {
  it("giao bù chưa xuất kho + lập được đơn sản xuất → link mở hộp lập đúng thẻ", () => {
    expect(show(executed, COORDINATOR)).toHaveAttribute(
      "href",
      "/admin/production-orders?makeUp=card-1&makeUpOrder=o-1",
    );
  });

  it("không có production-orders:CREATE → không có link", () => {
    expect(show(executed, [ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.hold])).toBeNull();
  });

  it("đã xuất kho, hoặc hướng là giảm trừ → không có link", () => {
    expect(show({ ...executed, makeUpReleasedAt: "2026-12-21T03:00:00Z" }, COORDINATOR)).toBeNull();
    expect(show({ ...executed, choice: "REDUCE" }, COORDINATOR)).toBeNull();
  });

  it("đơn đã đóng phần còn lại nên giao bù bị huỷ theo → không có link, không còn 'chờ kho xuất kho'", () => {
    const waiting = SHORTFALL_LABELS.makeUpProgress.waitingAlone;
    show(executed, COORDINATOR);
    expect(screen.getByText(waiting)).toBeInTheDocument();
    cleanup();
    expect(show(executed, COORDINATOR, orderStillDelivers({ status: "Delivered" }))).toBeNull();
    expect(screen.queryByText(waiting)).toBeNull();
  });

  it("đơn còn hàng phải giao: đang giao, giao một phần, đang giữ; không còn: đã giao đủ, đã đóng, đã huỷ", () => {
    for (const status of ["Shipped", "Partially Fulfilled", "On Hold", "Picking"] as const)
      expect(orderStillDelivers({ status })).toBe(true);
    for (const status of ["Delivered", "Completed", "Closed", "Cancelled"] as const)
      expect(orderStillDelivers({ status })).toBe(false);
  });
});
