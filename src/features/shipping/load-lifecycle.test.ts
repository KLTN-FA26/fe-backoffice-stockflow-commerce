import { describe, expect, it } from "vitest";

import { formatDateTime } from "@/lib/format/date";

import {
  bookedComplete,
  dispatchedLoad,
  documentPack,
  ftlLoad,
  loadingFtl,
  packPrintedLoad,
  plannedLoad,
} from "./__fixtures__/ftl-load";
import { loadShipment, parcel } from "./__fixtures__/load";
import { isLoadDone, loadLifecycle } from "./load-lifecycle";

const STEPS = ["Lên kế hoạch", "Đặt xe", "In bộ chứng từ", "Bàn giao", "Đang giao", "Kết quả giao"];
const shipmentOf = (status: "HANDED_OVER" | "DELIVERED" | "RETURNED" | "DELIVERY_FAILED") =>
  loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", false)], { status });

describe("loadLifecycle — các bước của chuyến (không còn 'Bắt đầu xếp hàng')", () => {
  it("sáu bước theo thứ tự chủ chốt 04/12/2026", () => {
    expect(loadLifecycle(plannedLoad())?.steps).toEqual(STEPS);
  });

  it("chưa đặt xe → bước hiện tại là 'Đặt xe'; Lên kế hoạch đã qua", () => {
    expect(loadLifecycle(plannedLoad())?.current).toBe(1);
  });

  it("đã đặt xe, chưa in bộ → 'In bộ chứng từ'; mốc giờ đặt xe ở bước Đặt xe", () => {
    const lifecycle = loadLifecycle(bookedComplete());
    expect(lifecycle?.current).toBe(2);
    expect(lifecycle?.notes[1]).toBe(formatDateTime("2026-10-21T01:00:00Z"));
    expect(lifecycle?.notes[2]).toBeNull();
  });

  it("bộ đã in còn khớp → 'Bàn giao', kèm giờ in", () => {
    const lifecycle = loadLifecycle(packPrintedLoad());
    expect(lifecycle?.current).toBe(3);
    expect(lifecycle?.notes[2]).toBe(formatDateTime("2026-10-21T02:00:00Z"));
  });

  it("in rồi mà chuyến đổi → quay lại 'In bộ chứng từ'", () => {
    expect(
      loadLifecycle(packPrintedLoad({ documentPack: documentPack({ current: false }) }))?.current,
    ).toBe(2);
  });

  it("chuyến cũ còn LOADING: như xe đã đặt — 'In bộ chứng từ' khi chưa in, 'Bàn giao' khi đã in", () => {
    expect(loadLifecycle(loadingFtl())?.current).toBe(2);
    expect(loadLifecycle(loadingFtl({ documentPack: documentPack() }))?.current).toBe(3);
  });

  it("đã bàn giao, chưa có mốc 'đang giao' → 'Đang giao'; giờ bàn giao ở bước Bàn giao", () => {
    const lifecycle = loadLifecycle(dispatchedLoad({ shipments: [shipmentOf("HANDED_OVER")] }));
    expect(lifecycle?.current).toBe(4);
    expect(lifecycle?.notes[3]).toBe(formatDateTime("2026-10-21T04:00:00Z"));
  });

  it("đã ghi mốc 'đang giao' → 'Kết quả giao', giờ mốc ở bước Đang giao", () => {
    const lifecycle = loadLifecycle(
      dispatchedLoad({
        shipments: [shipmentOf("HANDED_OVER")],
        trackingMilestones: [{ milestone: "IN_TRANSIT", reportedAt: "2026-10-21T06:00:00Z" }],
      }),
    );
    expect(lifecycle?.current).toBe(5);
    expect(lifecycle?.notes[4]).toBe(formatDateTime("2026-10-21T06:00:00Z"));
  });

  it("mọi lô đã có kết quả cuối → đã qua hết các bước", () => {
    const load = dispatchedLoad({ shipments: [shipmentOf("DELIVERED")] });
    expect(isLoadDone(load)).toBe(true);
    expect(loadLifecycle(load)?.current).toBe(STEPS.length);
  });

  it("giao thất bại chưa phải kết quả cuối (còn giao lại / hoàn về)", () => {
    expect(isLoadDone({ shipments: [shipmentOf("DELIVERY_FAILED")] })).toBe(false);
    expect(isLoadDone({ shipments: [shipmentOf("RETURNED")] })).toBe(true);
  });

  it("chuyến đã huỷ → không có thanh", () => {
    expect(loadLifecycle(ftlLoad({ status: "CANCELLED" }))).toBeNull();
  });
});
