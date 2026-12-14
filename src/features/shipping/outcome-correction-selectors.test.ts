import { describe, expect, it } from "vitest";

import { apiShipment } from "./__fixtures__/load";
import {
  correctionResults,
  currentResult,
  outcomeOf,
  photosOnFile,
  prefillCartons,
  receivedAfter,
  sameCartonOutcomes,
} from "./outcome-correction-selectors";

import type { DeliveryRecord, DeliveryRecordCarton, Shipment } from "./types";

const carton = (
  patch: Partial<DeliveryRecordCarton> & { packageId: string },
): DeliveryRecordCarton => ({
  labelCode: patch.packageId,
  outcome: "RECEIVED",
  photos: [],
  ...patch,
});
const record = (patch: Partial<DeliveryRecord> = {}): DeliveryRecord => ({
  result: "DELIVERED_WITH_EXCEPTIONS",
  recordedAt: "2026-12-11T03:00:00Z",
  enteredOnBehalf: false,
  podFiles: [],
  evidenceFiles: [],
  cartons: [carton({ packageId: "p1" }), carton({ packageId: "p2", outcome: "MISSING" })],
  receivedCartons: 1,
  refusedCartons: 0,
  missingCartons: 1,
  ...patch,
});
const withRecord = (status: Shipment["shipment"]["status"], r?: DeliveryRecord): Shipment => ({
  ...apiShipment({ status, packageCount: 2 }),
  deliveryRecord: r,
});

describe("correctionResults — chiều sửa (docs 09 §5.1, hợp đồng P6)", () => {
  it("đã giao ↔ có ngoại lệ ↔ giao thất bại mọi chiều; có ngoại lệ → có ngoại lệ (sửa từng thùng)", () => {
    expect(correctionResults("DELIVERED")).toEqual(["DELIVERED_WITH_EXCEPTIONS", "FAILED"]);
    expect(correctionResults("DELIVERED_WITH_EXCEPTIONS")).toEqual([
      "DELIVERED",
      "DELIVERED_WITH_EXCEPTIONS",
      "FAILED",
    ]);
    expect(correctionResults("DELIVERY_FAILED")).toEqual([
      "DELIVERED",
      "DELIVERED_WITH_EXCEPTIONS",
    ]);
  });

  it("hàng đã hoàn về, lô chưa có kết quả, lô huỷ: không sửa", () => {
    for (const status of ["RETURNED", "HANDED_OVER", "READY_TO_DISPATCH", "CANCELLED", "UNKNOWN"]) {
      expect(correctionResults(status), status).toEqual([]);
    }
  });

  it("mã kết quả của form → trạng thái gửi BE", () => {
    expect(outcomeOf("FAILED")).toBe("DELIVERY_FAILED");
    expect(outcomeOf("DELIVERED_WITH_EXCEPTIONS")).toBe("DELIVERED_WITH_EXCEPTIONS");
  });
});

describe("currentResult — kết quả hiện hành", () => {
  it("có `current` (đã sửa) → lấy current, không lấy bản ghi của tài xế", () => {
    const now = {
      status: "DELIVERED",
      cartons: [],
      receivedCartons: 2,
      refusedCartons: 0,
      missingCartons: 0,
    };
    const data = withRecord("DELIVERED", record({ current: now }));
    expect(currentResult(data)).toEqual({ status: "DELIVERED", cartons: [], received: 2 });
  });

  it("chưa sửa → bản ghi của tài xế; lô cũ không bản ghi → theo trạng thái", () => {
    expect(currentResult(withRecord("DELIVERED_WITH_EXCEPTIONS", record())).received).toBe(1);
    expect(currentResult(withRecord("DELIVERED")).received).toBe(2);
    expect(currentResult(withRecord("DELIVERY_FAILED")).received).toBe(0);
  });
});

describe("prefillCartons + photosOnFile — bảng từng thùng điền sẵn", () => {
  it("giữ kết quả / lý do / ghi chú của thùng hiện hành; thùng không có → Nhận; lý do đã bỏ → chọn lại", () => {
    const current = [
      carton({ packageId: "p1", outcome: "REFUSED", refusalReason: "WET", note: "ướt góc" }),
      carton({ packageId: "p2", outcome: "REFUSED", refusalReason: "CUSTOMER_OTHER" }),
    ];
    expect(
      prefillCartons([{ packageId: "p1" }, { packageId: "p2" }, { packageId: "p3" }], current),
    ).toEqual([
      {
        packageId: "p1",
        outcome: "REFUSED",
        refusalReason: "WET",
        photoUploadIds: [],
        note: "ướt góc",
      },
      {
        packageId: "p2",
        outcome: "REFUSED",
        refusalReason: undefined,
        photoUploadIds: [],
        note: "",
      },
      {
        packageId: "p3",
        outcome: "RECEIVED",
        refusalReason: undefined,
        photoUploadIds: [],
        note: "",
      },
    ]);
  });

  it("chỉ thùng 'Từ chối' có ảnh mới được giữ ảnh cũ", () => {
    const photo = { fileId: "f", fileName: "a.jpg" };
    expect(
      photosOnFile([
        carton({ packageId: "p1", outcome: "REFUSED", photos: [photo] }),
        carton({ packageId: "p2", outcome: "REFUSED" }),
        carton({ packageId: "p3", outcome: "MISSING", photos: [photo] }),
      ]),
    ).toEqual(["p1"]);
  });
});

describe("receivedAfter — xem trước 'Số thùng nhận: X → Y'", () => {
  const cartons = [{ outcome: "RECEIVED" }, { outcome: "REFUSED" }, { outcome: "RECEIVED" }];
  it("đã giao = mọi thùng; thất bại = 0; có ngoại lệ = số thùng Nhận; chưa chọn = null", () => {
    expect(receivedAfter("DELIVERED", cartons, 3)).toBe(3);
    expect(receivedAfter("FAILED", cartons, 3)).toBe(0);
    expect(receivedAfter("DELIVERED_WITH_EXCEPTIONS", cartons, 3)).toBe(2);
    expect(receivedAfter(undefined, cartons, 3)).toBeNull();
  });
});

describe("sameCartonOutcomes — lần sửa không đổi gì", () => {
  const p1 = { packageId: "p1", outcome: "RECEIVED" };
  const p2 = { packageId: "p2", outcome: "REFUSED", refusalReason: "WET" };
  it("cùng kết quả + lý do → giống; đổi kết quả hoặc lý do từ chối → khác", () => {
    expect(sameCartonOutcomes([p1, p2], [p1, p2])).toBe(true);
    expect(sameCartonOutcomes([p1, p2], [p1, { ...p2, refusalReason: "TORN" }])).toBe(false);
    expect(sameCartonOutcomes([p1, p2], [{ ...p1, outcome: "MISSING" }, p2])).toBe(false);
  });
});
