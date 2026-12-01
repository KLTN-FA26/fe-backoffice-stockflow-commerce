import { describe, expect, it } from "vitest";

import { DELIVERY_FAILURE_CASE_STATUSES, ORDER_PERMISSIONS } from "@/constants";

import {
  DELIVERY_FAILURE_TRANSITIONS,
  allowedDeliveryFailureActions,
  blocksRemainderClosure,
  canCancelWithoutCase,
  canCloseLostShipment,
  isStrayRecord,
  mayHaveDeliveryFailures,
  newestFirst,
  terminationContext,
} from "./delivery-failure-lifecycle";

import type { PermissionCode } from "@/lib/auth";
import type { DeliveryFailureCase } from "./delivery-failure-schemas";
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
/** Quản lý kho: đọc ca hàng về kho mình, không quyết định (release là việc ở màn release). */
const WAREHOUSE_MANAGER = checker([ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.release]);
/** Điều phối đơn: huỷ / đóng phần còn lại, KHÔNG có giữ đơn (không giao lại / rút) và APPROVE thất lạc. */
const COORDINATOR = checker([ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.cancel]);

const HOLD = { status: "On Hold", holdReason: "DELIVERY_FAILED" } as const;
const NOT_HELD = { status: "Partially Fulfilled", holdReason: null } as const;

type Gated = Pick<DeliveryFailureCase, "status" | "decisionOptions" | "nextBatch">;
const NEXT = { id: "b-3", seq: 3, windowStart: null, windowEnd: null };

describe("DELIVERY_FAILURE_TRANSITIONS (BE DeliveryFailureCase, D58)", () => {
  it("phủ mọi trạng thái BE + UNKNOWN", () => {
    expect(Object.keys(DELIVERY_FAILURE_TRANSITIONS).sort()).toEqual(
      [...DELIVERY_FAILURE_CASE_STATUSES, "UNKNOWN"].sort(),
    );
  });

  it("OPEN → giao lại hoặc chấm dứt; REDELIVERY → rút (OPEN) / đã giao lại / chấm dứt", () => {
    expect(DELIVERY_FAILURE_TRANSITIONS.OPEN).toEqual(["REDELIVERY", "CANCELLED"]);
    expect(DELIVERY_FAILURE_TRANSITIONS.REDELIVERY).toEqual(["OPEN", "REDELIVERED", "CANCELLED"]);
  });

  it("REDELIVERED / CANCELLED / UNKNOWN là terminal — không cạnh nào", () => {
    expect(DELIVERY_FAILURE_TRANSITIONS.REDELIVERED).toEqual([]);
    expect(DELIVERY_FAILURE_TRANSITIONS.CANCELLED).toEqual([]);
    expect(DELIVERY_FAILURE_TRANSITIONS.UNKNOWN).toEqual([]);
  });
});

describe("allowedDeliveryFailureActions — theo decisionOptions của BE + quyền (§2.B)", () => {
  const awaiting: Gated = {
    status: "OPEN",
    decisionOptions: ["OWN_TRIP", "WITH_NEXT_BATCH", "TERMINATE"],
    nextBatch: NEXT,
  };

  it("hàng đã về, chờ quyết, có đợt sau + Sale → ba nút", () => {
    expect(allowedDeliveryFailureActions(awaiting, SALES)).toEqual([
      "redeliver-own-trip",
      "redeliver-with-next-batch",
      "terminate",
    ]);
  });

  it("đợt cuối / không đi kèm được (nextBatch null) → không có giao kèm đợt sau dù BE còn trả", () => {
    expect(allowedDeliveryFailureActions({ ...awaiting, nextBatch: null }, SALES)).toEqual([
      "redeliver-own-trip",
      "terminate",
    ]);
  });

  it("hàng đang về: BE chỉ trả TERMINATE → chỉ Chấm dứt", () => {
    const inTransit: Gated = { status: "OPEN", decisionOptions: ["TERMINATE"], nextBatch: null };
    expect(allowedDeliveryFailureActions(inTransit, SALES)).toEqual(["terminate"]);
  });

  it("đã quyết giao lại, chưa release → Chấm dứt + Rút quyết định", () => {
    const decided: Gated = {
      status: "REDELIVERY",
      decisionOptions: ["TERMINATE", "WITHDRAW"],
      nextBatch: null,
    };
    expect(allowedDeliveryFailureActions(decided, SALES)).toEqual(["terminate", "withdraw"]);
  });

  it("Điều phối đơn (chỉ quyền huỷ) → chỉ Chấm dứt, không giao lại / rút", () => {
    expect(allowedDeliveryFailureActions(awaiting, COORDINATOR)).toEqual(["terminate"]);
  });

  it("Quản lý kho (chỉ đọc) → không nút nào", () => {
    expect(allowedDeliveryFailureActions(awaiting, WAREHOUSE_MANAGER)).toEqual([]);
  });

  it("ca đã đóng / trạng thái lạ → không nút dù BE trả lựa chọn (dữ liệu lệch)", () => {
    for (const status of ["CANCELLED", "REDELIVERED", "UNKNOWN"] as const) {
      expect(allowedDeliveryFailureActions({ ...awaiting, status }, SALES)).toEqual([]);
    }
  });

  it("WITHDRAW trên ca OPEN (không có cạnh rút) → bỏ", () => {
    expect(
      allowedDeliveryFailureActions(
        { status: "OPEN", decisionOptions: ["WITHDRAW"], nextBatch: null },
        SALES,
      ),
    ).toEqual([]);
  });
});

describe("terminationContext — ô bắt buộc của chấm dứt (§2.C')", () => {
  const cases = [
    { caseId: "a", status: "OPEN" },
    { caseId: "b", status: "OPEN" },
    { caseId: "c", status: "REDELIVERY" },
    { caseId: "d", status: "CANCELLED" },
  ] as const;

  it("ca OPEN: cần nguyên nhân + nguyên nhân cho MỖI ca OPEN khác (không tính REDELIVERY / đã đóng)", () => {
    expect(
      terminationContext({ caseId: "a", status: "OPEN", awaitingDecision: true }, cases),
    ).toEqual({
      needsCause: true,
      strayRecord: false,
      otherOpenCaseIds: ["b"],
    });
  });

  it("ca REDELIVERY: không cần nguyên nhân (giữ lúc quyết), vẫn cần cho các ca OPEN", () => {
    expect(
      terminationContext({ caseId: "c", status: "REDELIVERY", awaitingDecision: false }, cases),
    ).toEqual({ needsCause: false, strayRecord: false, otherOpenCaseIds: ["a", "b"] });
  });

  it("bản ghi lạc: chỉ đóng chính nó — cần nguyên nhân, không căn cứ, không đụng ca khác", () => {
    expect(
      terminationContext({ caseId: "a", status: "OPEN", awaitingDecision: false }, cases),
    ).toEqual({
      needsCause: true,
      strayRecord: true,
      otherOpenCaseIds: [],
    });
  });

  it("chưa có ca: không nguyên nhân của ca, cần cho mọi ca OPEN", () => {
    expect(terminationContext(null, cases)).toEqual({
      needsCause: false,
      strayRecord: false,
      otherOpenCaseIds: ["a", "b"],
    });
  });
});

describe("isStrayRecord / blocksRemainderClosure / mayHaveDeliveryFailures", () => {
  it("bản ghi lạc = OPEN mà đơn không còn nợ hàng của lô", () => {
    expect(isStrayRecord({ status: "OPEN", awaitingDecision: false })).toBe(true);
    expect(isStrayRecord({ status: "OPEN", awaitingDecision: true })).toBe(false);
    expect(isStrayRecord({ status: "CANCELLED", awaitingDecision: false })).toBe(false);
  });

  it("đóng phần còn lại bị chặn khi còn ca chờ quyết hoặc REDELIVERY (§2.E mục 3)", () => {
    expect(blocksRemainderClosure([{ status: "OPEN", awaitingDecision: true }])).toBe(true);
    expect(blocksRemainderClosure([{ status: "REDELIVERY", awaitingDecision: false }])).toBe(true);
    expect(
      blocksRemainderClosure([
        { status: "OPEN", awaitingDecision: false },
        { status: "CANCELLED", awaitingDecision: false },
        { status: "REDELIVERED", awaitingDecision: false },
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

describe("newestFirst — lịch sử mới nhất trước (BE trả cũ nhất trước)", () => {
  it("sắp theo thời điểm, giá trị hỏng xếp cuối, không đổi mảng gốc", () => {
    const cases = [
      { openedAt: "2026-11-10T03:00:00Z" },
      { openedAt: "not-a-date" },
      { openedAt: "2026-11-12T03:00:00+07:00" },
    ];
    expect(newestFirst(cases).map((c) => c.openedAt)).toEqual([
      "2026-11-12T03:00:00+07:00",
      "2026-11-10T03:00:00Z",
      "not-a-date",
    ]);
    expect(cases[0]?.openedAt).toBe("2026-11-10T03:00:00Z");
  });
});

describe("canCancelWithoutCase — chấm dứt khi lô hoàn chưa có ca", () => {
  const shipment = (shipmentId: string, status: Order["shipments"][number]["status"]) =>
    ({ shipmentId, status }) as Order["shipments"][number];
  const held: Pick<Order, "status" | "holdReason" | "shipments"> = {
    ...HOLD,
    shipments: [shipment("s-1", "DELIVERED"), shipment("s-2", "RETURNED")],
  };

  it("đơn giữ vì giao thất bại + lô RETURNED chưa có hồ sơ + Sale → được huỷ", () => {
    expect(canCancelWithoutCase(held, [], SALES)).toBe(true);
  });

  it("mọi lô RETURNED đã có hồ sơ → quyết trên hồ sơ, không huỷ không-hồ-sơ", () => {
    expect(canCancelWithoutCase(held, [{ shipmentId: "s-2" }], SALES)).toBe(false);
  });

  it("đơn giữ vì lý do khác / không giữ → không", () => {
    expect(canCancelWithoutCase({ ...held, holdReason: "ADDRESS" }, [], SALES)).toBe(false);
    expect(canCancelWithoutCase({ ...held, ...NOT_HELD }, [], SALES)).toBe(false);
  });

  it("thiếu quyền huỷ → không", () => {
    expect(canCancelWithoutCase(held, [], WAREHOUSE_MANAGER)).toBe(false);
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
