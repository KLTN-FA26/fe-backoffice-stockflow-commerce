import { describe, expect, it } from "vitest";

import { DELIVERY_FAILURE_CASE_LABELS } from "@/constants";

import {
  deliveryFailureCaseDisplay,
  decisionLastDay,
  mayHaveMissedRide,
  redeliveryFeeStateText,
  ridersOfBatch,
  showsDecisionNote,
} from "./delivery-failure-display";

import type { Order } from "./types";

const S = DELIVERY_FAILURE_CASE_LABELS.status;
const base = {
  status: "OPEN",
  closure: null,
  awaitingReceipt: false,
  awaitingDecision: false,
  releasedAt: null,
  failureReason: "REFUSED",
  legacy: true,
} as const;

describe("deliveryFailureCaseDisplay — nhãn ca theo §2.B", () => {
  it.each([
    [{ awaitingReceipt: true, awaitingDecision: true }, S.awaitingReceipt],
    [{ awaitingDecision: true }, S.awaitingDecision],
    [{}, S.strayRecord],
    [{ status: "REDELIVERY" }, S.redeliveryPending],
    [{ status: "REDELIVERY", releasedAt: "2026-12-01T03:00:00Z" }, S.redelivering],
    [{ status: "REDELIVERED" }, S.redelivered],
    [{ status: "CANCELLED", closure: "CANCELLED_BY_SALES" }, S.terminated],
    [
      { status: "CANCELLED", closure: "RECORDED_ON_RETURN", failureReason: "LOST" },
      S.recordedCarrierFault,
    ],
    [{ status: "CANCELLED", closure: "RECORDED_ON_RETURN" }, S.recorded],
  ] as const)("%o → %s", (patch, label) => {
    expect(deliveryFailureCaseDisplay({ ...base, ...patch }).label).toBe(label);
  });

  it("ca P7 (không legacy) → nhãn §5.7 theo trạng thái, kể cả Chờ khách hẹn lại", () => {
    const p7 = { ...base, legacy: false } as const;
    expect(deliveryFailureCaseDisplay(p7).label).toBe("Chờ Sale quyết định");
    expect(deliveryFailureCaseDisplay({ ...p7, status: "AWAITING_CUSTOMER" }).label).toBe(
      "Chờ khách hẹn lại",
    );
    expect(deliveryFailureCaseDisplay({ ...p7, status: "CANCELLED" }).label).toBe("Đã chấm dứt");
  });

  it("CANCELLED không closure (BE cũ) / trạng thái lạ → nhãn trung tính, không đoán", () => {
    expect(deliveryFailureCaseDisplay({ ...base, status: "CANCELLED" }).label).toBe("Đã đóng");
    expect(deliveryFailureCaseDisplay({ ...base, status: "UNKNOWN" }).label).toBe("Không rõ");
  });
});

describe("decisionLastDay — BE trả đầu ngày SAU ngày cuối (giờ VN)", () => {
  it("00:00 +07 ngày 19/11 → ngày cuối 18/11", () => {
    expect(decisionLastDay("2026-11-18T17:00:00Z")).toBe("18/11/2026");
  });
  it("null / hỏng → null", () => {
    expect(decisionLastDay(null)).toBeNull();
    expect(decisionLastDay("x")).toBeNull();
  });
});

describe("redeliveryFeeStateText — theo redeliveryFeeState, không tự suy", () => {
  const fee = { redeliveryFeeTotal: 540000, failedTripFee: 540000 };
  it("PENDING / CHARGED / DROPPED / null / lạ", () => {
    expect(redeliveryFeeStateText({ ...fee, redeliveryFeeState: "PENDING" }, "VND", false)).toMatch(
      /chờ kết quả chuyến giao lại/,
    );
    expect(redeliveryFeeStateText({ ...fee, redeliveryFeeState: "CHARGED" }, "VND", false)).toMatch(
      /^Đã thu/,
    );
    expect(redeliveryFeeStateText({ ...fee, redeliveryFeeState: "DROPPED" }, "VND", false)).toBe(
      "Không thu phí giao lại",
    );
    expect(redeliveryFeeStateText({ ...fee, redeliveryFeeState: null }, "VND", false)).toBeNull();
    expect(
      redeliveryFeeStateText({ ...fee, redeliveryFeeState: "UNKNOWN" }, "VND", false),
    ).toBeNull();
  });
  it("DROPPED khi đơn còn ca khác chưa đóng → báo có thể đổi", () => {
    expect(redeliveryFeeStateText({ ...fee, redeliveryFeeState: "DROPPED" }, "VND", true)).toMatch(
      /có thể đổi/,
    );
  });
});

describe("mayHaveMissedRide — lỡ chuyến (vòng 3, §4)", () => {
  const shipment = (shipmentId: string, handedOverAt: string | null) =>
    ({ shipmentId, handedOverAt }) as Order["shipments"][number];
  const failure = {
    status: "OPEN",
    awaitingDecision: true,
    goodsBackAt: "2026-11-20T03:00:00Z",
    shipmentId: "s-2",
  } as const;

  it("lô khác bàn giao SAU lúc hàng về mà ca vẫn chờ quyết → hiện câu giải thích", () => {
    expect(
      mayHaveMissedRide(failure, { shipments: [shipment("s-3", "2026-11-25T03:00:00Z")] }),
    ).toBe(true);
  });
  it("lô bàn giao trước lúc hàng về / chính lô của ca / ca không chờ → không", () => {
    expect(
      mayHaveMissedRide(failure, { shipments: [shipment("s-1", "2026-11-01T03:00:00Z")] }),
    ).toBe(false);
    expect(
      mayHaveMissedRide(failure, { shipments: [shipment("s-2", "2026-11-25T03:00:00Z")] }),
    ).toBe(false);
    expect(
      mayHaveMissedRide(
        { ...failure, status: "REDELIVERY" },
        { shipments: [shipment("s-3", "2026-11-25T03:00:00Z")] },
      ),
    ).toBe(false);
  });
});

describe("ridersOfBatch / showsDecisionNote", () => {
  it("chỉ ca giao kèm đúng đợt, đang / đã giao lại, có phiếu", () => {
    const rider = {
      redeliveryMode: "WITH_NEXT_BATCH",
      travelsWithBatchId: "b-3",
      status: "REDELIVERY",
      receiptNumber: "RR-1",
    } as const;
    expect(
      ridersOfBatch(
        [
          rider,
          { ...rider, travelsWithBatchId: "b-4", receiptNumber: "RR-2" },
          { ...rider, redeliveryMode: "OWN_TRIP", receiptNumber: "RR-3" },
          { ...rider, status: "OPEN", receiptNumber: "RR-4" },
        ],
        "b-3",
      ),
    ).toEqual(["RR-1"]);
  });

  it("ghi chú hệ thống của lần đóng khi nhận hàng không hiện", () => {
    expect(showsDecisionNote({ decisionNote: "Closed", closure: "RECORDED_ON_RETURN" })).toBe(
      false,
    );
    expect(showsDecisionNote({ decisionNote: "Khách đồng ý", closure: "CANCELLED_BY_SALES" })).toBe(
      true,
    );
    expect(showsDecisionNote({ decisionNote: null, closure: null })).toBe(false);
  });
});
