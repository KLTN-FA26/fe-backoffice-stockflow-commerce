import { describe, expect, it } from "vitest";

import {
  blockedOrder,
  assignedLoad,
  documentPack,
  ftlLoad,
  packPrintedLoad,
} from "./__fixtures__/ftl-load";
import { loadShipment, parcel } from "./__fixtures__/load";
import { handoverBlockers } from "./handover-gate";
import { isPackCurrent, isPackOutdated, packMissing, reprintCount } from "./handover-pack";

describe("handoverBlockers — vì sao nút xác nhận bàn giao khoá (R7, BR-18, BR-23, SPEC 04/12/2026 §6.2)", () => {
  it("đã phân xe & tài xế, bộ chứng từ đã in còn khớp, không đơn bị chặn → không có lý do", () => {
    expect(handoverBlockers(packPrintedLoad())).toEqual([]);
  });

  it("chưa có lô nào → empty", () => {
    expect(handoverBlockers(packPrintedLoad({ shipmentCount: 0, shipments: [] }))).toEqual([
      { kind: "empty" },
    ]);
  });

  it("chưa phân xe / tài xế (BR-23, BE 409 LOAD_NOT_ASSIGNED): một dòng, không còn mã vận đơn", () => {
    for (const patch of [{ driverName: undefined }, { vehiclePlate: undefined }]) {
      expect(handoverBlockers(packPrintedLoad(patch))).toEqual([{ kind: "notAssigned" }]);
    }
    expect(handoverBlockers(packPrintedLoad({ waybillNo: undefined }))).toEqual([]);
  });

  it("chuỗi trắng cũng là chưa phân", () => {
    expect(packMissing(assignedLoad({ driverName: "  ", vehiclePlate: "" }))).toEqual([
      "notAssigned",
    ]);
  });

  it("tài xế đã phân không còn hợp lệ (BE `missingForPack` DRIVER_NOT_ELIGIBLE, 409 LOAD_DRIVER_NOT_ELIGIBLE)", () => {
    expect(handoverBlockers(packPrintedLoad({ missingForPack: ["DRIVER_NOT_ELIGIBLE"] }))).toEqual([
      { kind: "driverNotEligible" },
    ]);
    // Mã cũ của BE trước XR-2 không còn chặn
    expect(packMissing(assignedLoad({ missingForPack: ["DRIVER", "PLATE", "WAYBILL"] }))).toEqual(
      [],
    );
  });

  it("còn thùng cần in lại nhãn: số thùng đếm từ hàng trên xe", () => {
    const shipments = [
      loadShipment("SO-1-S1", [
        parcel("PKG-SO-1-1", false, { needsReprint: true }),
        parcel("PKG-SO-1-2", false, { needsReprint: true }),
        parcel("PKG-SO-1-3", false),
      ]),
    ];
    const load = packPrintedLoad({ shipments });
    expect(reprintCount(load)).toBe(2);
    expect(handoverBlockers(load)).toEqual([{ kind: "reprint", count: 2 }]);
  });

  it("BE báo REPRINT mà thùng chưa mang cờ → vẫn một dòng 'cần in lại nhãn', không đếm bậy", () => {
    expect(handoverBlockers(packPrintedLoad({ missingForPack: ["REPRINT"] }))).toEqual([
      { kind: "reprint", count: 0 },
    ]);
  });

  it("chưa in bộ chứng từ → documents; in rồi mà chuyến đổi → documentsOutdated", () => {
    expect(handoverBlockers(assignedLoad())).toEqual([{ kind: "documents" }]);
    const outdated = packPrintedLoad({ documentPack: documentPack({ current: false }) });
    expect(handoverBlockers(outdated)).toEqual([{ kind: "documentsOutdated" }]);
    expect(isPackOutdated(outdated)).toBe(true);
    expect(isPackCurrent(outdated)).toBe(false);
  });

  it("từng đơn chưa được phép đi là một lý do riêng, kể cả khi bộ chứng từ đã in", () => {
    const order = blockedOrder();
    expect(handoverBlockers(packPrintedLoad({ handoverWarnings: [order] }))).toEqual([
      { kind: "order", order },
    ]);
  });

  it("BE cũ chưa trả documentPack: coi như chưa in (không đoán là đã in)", () => {
    const old = ftlLoad({ documentPack: undefined });
    expect(handoverBlockers(old)).toEqual([{ kind: "documents" }]);
  });
});
