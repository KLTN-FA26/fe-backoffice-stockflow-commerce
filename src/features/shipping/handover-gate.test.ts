import { describe, expect, it } from "vitest";

import {
  blockedOrder,
  bookedComplete,
  documentPack,
  ftlLoad,
  packPrintedLoad,
} from "./__fixtures__/ftl-load";
import { loadShipment, parcel } from "./__fixtures__/load";
import { handoverBlockers } from "./handover-gate";
import { isPackCurrent, isPackOutdated, packMissing, reprintCount } from "./handover-pack";

describe("handoverBlockers — vì sao nút xác nhận bàn giao khoá (R7, BR-18, SPEC 04/12/2026 §6.2)", () => {
  it("đủ tài xế / biển số / mã vận đơn, bộ chứng từ đã in còn khớp, không đơn bị chặn → không có lý do", () => {
    expect(handoverBlockers(packPrintedLoad())).toEqual([]);
  });

  it("chưa có lô nào → empty", () => {
    expect(handoverBlockers(packPrintedLoad({ shipmentCount: 0, shipments: [] }))).toEqual([
      { kind: "empty" },
    ]);
  });

  it("thiếu tên tài xế, biển số, mã vận đơn: mỗi thứ một dòng, theo thứ tự tài xế → biển số → mã vận đơn", () => {
    const blockers = handoverBlockers(
      packPrintedLoad({ driverName: undefined, vehiclePlate: undefined, waybillNo: undefined }),
    );
    expect(blockers).toEqual([{ kind: "driver" }, { kind: "plate" }, { kind: "waybill" }]);
  });

  it("chuỗi trắng cũng là thiếu (BE 409 LOAD_DRIVER_MISSING / LOAD_PLATE_MISSING / LOAD_WAYBILL_MISSING)", () => {
    expect(
      packMissing(bookedComplete({ driverName: "  ", vehiclePlate: "", waybillNo: " " })),
    ).toEqual(["driver", "plate", "waybill"]);
  });

  it("còn thùng cần in lại nhãn: số thùng đếm từ kiện trên xe", () => {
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

  it("BE báo REPRINT mà kiện chưa mang cờ → vẫn một dòng 'cần in lại nhãn', không đếm bậy", () => {
    expect(handoverBlockers(packPrintedLoad({ missingForPack: ["REPRINT"] }))).toEqual([
      { kind: "reprint", count: 0 },
    ]);
  });

  it("chưa in bộ chứng từ → documents; in rồi mà chuyến đổi → documentsOutdated", () => {
    expect(handoverBlockers(bookedComplete())).toEqual([{ kind: "documents" }]);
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
    const old = ftlLoad({ waybillNo: "VD-1", documentPack: undefined });
    expect(handoverBlockers(old)).toEqual([{ kind: "documents" }]);
  });
});
