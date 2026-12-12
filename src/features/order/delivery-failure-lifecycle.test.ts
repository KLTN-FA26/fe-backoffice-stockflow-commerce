import { describe, expect, it } from "vitest";

import { ORDER_PERMISSIONS } from "@/constants";

import {
  blocksRemainderClosure,
  canCloseLostShipment,
  isStrayRecord,
  mayHaveDeliveryFailures,
} from "./delivery-failure-lifecycle";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "./types";

const checker = (codes: readonly PermissionCode[]) => (code: PermissionCode) =>
  codes.includes(code);

/** Sale (BE seed): đọc đơn + giữ / gỡ giữ + huỷ / đóng phần còn lại + đóng phần thất lạc (PR-0 V20261216000050). */
const SALES = checker([
  ORDER_PERMISSIONS.read,
  ORDER_PERMISSIONS.hold,
  ORDER_PERMISSIONS.cancel,
  ORDER_PERMISSIONS.lostShipmentClosure,
]);
/** Điều phối đơn: huỷ / đóng phần còn lại, KHÔNG có APPROVE thất lạc. */
const COORDINATOR = checker([ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.cancel]);

describe("isStrayRecord / blocksRemainderClosure / mayHaveDeliveryFailures", () => {
  it("bản ghi lạc = OPEN mà đơn không còn nợ hàng của lô", () => {
    expect(isStrayRecord({ status: "OPEN", awaitingDecision: false })).toBe(true);
    expect(isStrayRecord({ status: "OPEN", awaitingDecision: true })).toBe(false);
    expect(isStrayRecord({ status: "CANCELLED", awaitingDecision: false })).toBe(false);
  });

  it("ca cũ D58: đóng phần còn lại bị chặn khi còn ca chờ quyết hoặc REDELIVERY (§2.E mục 3)", () => {
    const legacy = { legacy: true } as const;
    expect(blocksRemainderClosure([{ ...legacy, status: "OPEN", awaitingDecision: true }])).toBe(
      true,
    );
    expect(
      blocksRemainderClosure([{ ...legacy, status: "REDELIVERY", awaitingDecision: false }]),
    ).toBe(true);
    expect(
      blocksRemainderClosure([
        { ...legacy, status: "OPEN", awaitingDecision: false },
        { ...legacy, status: "CANCELLED", awaitingDecision: false },
        { ...legacy, status: "REDELIVERED", awaitingDecision: false },
      ]),
    ).toBe(false);
  });

  it("ca P7: mọi ca chưa đóng chặn đóng phần còn lại (docs 17 §4.15 bước 67), kể cả Chờ khách hẹn lại", () => {
    const p7 = { legacy: false, awaitingDecision: false } as const;
    for (const status of ["OPEN", "REDELIVERY", "AWAITING_CUSTOMER"] as const) {
      expect(blocksRemainderClosure([{ ...p7, status }])).toBe(true);
    }
    expect(
      blocksRemainderClosure([
        { ...p7, status: "REDELIVERED" },
        { ...p7, status: "CANCELLED" },
      ]),
    ).toBe(false);
  });

  it("khối ca hiện sớm: giữ DELIVERY_FAILED, hoặc có lô DELIVERY_FAILED / RETURNED", () => {
    const shipment = (status: Order["shipments"][number]["status"]) =>
      ({ shipmentId: "s", status }) as Order["shipments"][number];
    expect(mayHaveDeliveryFailures({ holdReason: "DELIVERY_FAILED", shipments: [] })).toBe(true);
    expect(
      mayHaveDeliveryFailures({ holdReason: null, shipments: [shipment("DELIVERY_FAILED")] }),
    ).toBe(true);
    expect(mayHaveDeliveryFailures({ holdReason: null, shipments: [shipment("RETURNED")] })).toBe(
      true,
    );
    expect(mayHaveDeliveryFailures({ holdReason: null, shipments: [shipment("DELIVERED")] })).toBe(
      false,
    );
  });
});

describe("canCloseLostShipment — đóng phần thất lạc (Q-12, F-5)", () => {
  const lost = { status: "DELIVERY_FAILED", failureReason: "LOST", lostClosable: null } as const;
  const order = { status: "Partially Fulfilled" } as const;

  it("lô giao thất bại vì thất lạc + quyền APPROVE → được", () => {
    expect(canCloseLostShipment(order, lost, SALES)).toBe(true);
  });

  it("BE nói lô đã đóng (lostClosable=false, lô vẫn DELIVERY_FAILED + LOST) → không mở lại nút", () => {
    expect(canCloseLostShipment(order, { ...lost, lostClosable: false }, SALES)).toBe(false);
    expect(canCloseLostShipment(order, { ...lost, lostClosable: true }, SALES)).toBe(true);
  });

  it("không có APPROVE (chỉ có quyền huỷ) → không (QD Q-12: cần APPROVE riêng)", () => {
    expect(canCloseLostShipment(order, lost, COORDINATOR)).toBe(false);
  });

  it("lý do khác LOST, hoặc lô không còn giao thất bại → không", () => {
    expect(
      canCloseLostShipment(
        order,
        { status: "DELIVERY_FAILED", failureReason: "REFUSED", lostClosable: null },
        SALES,
      ),
    ).toBe(false);
    expect(
      canCloseLostShipment(
        order,
        { status: "RETURNED", failureReason: "LOST", lostClosable: null },
        SALES,
      ),
    ).toBe(false);
    expect(
      canCloseLostShipment(
        order,
        { status: "DELIVERED", failureReason: null, lostClosable: null },
        SALES,
      ),
    ).toBe(false);
  });

  it("G1: lô hãng báo đã hoàn (RETURNED) mà hàng không về kho — BE lostClosable=true → được", () => {
    const returnedNeverArrived = {
      status: "RETURNED",
      failureReason: null,
      lostClosable: true,
    } as const;
    expect(canCloseLostShipment(order, returnedNeverArrived, SALES)).toBe(true);
    expect(canCloseLostShipment(order, returnedNeverArrived, COORDINATOR)).toBe(false);
    expect(
      canCloseLostShipment(order, { ...returnedNeverArrived, lostClosable: false }, SALES),
    ).toBe(false);
  });

  it.each(["Cancelled", "Completed", "Closed", "UNKNOWN"] as const)(
    "đơn %s → không (không còn nợ hàng / trạng thái lạ)",
    (status) => {
      expect(canCloseLostShipment({ status }, lost, SALES)).toBe(false);
      expect(canCloseLostShipment({ status }, { ...lost, lostClosable: true }, SALES)).toBe(false);
    },
  );
});
