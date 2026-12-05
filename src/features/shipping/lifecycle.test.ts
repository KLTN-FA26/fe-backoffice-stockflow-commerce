import { describe, expect, it } from "vitest";

import {
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS as OUTCOME,
  FULFILLMENT_DISPATCH_PERMISSIONS as DISPATCH,
  FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS as MILESTONE,
  LOAD_STATUSES,
  SHIPMENT_PERMISSIONS,
} from "@/constants";
import { LOAD_TRANSITIONS, SHIPMENT_TRANSITIONS } from "@/lib/domain/lifecycle";

import { blockedOrder, documentPack } from "./__fixtures__/ftl-load";
import { allowedLoadActions, hasLoadAction } from "./lifecycle";
import { loadNoActionReason } from "./load-no-action-reason";
import { allowedOutcomes, noOutcomeReason } from "./shipment-lifecycle";

import type { LoadGateState, ShippingActor } from "./lifecycle";

/** Bộ quyền theo seed BE — tên chỉ để đọc test, FE không đọc tên vai trò. */
const READ = [SHIPMENT_PERMISSIONS.viewPage, SHIPMENT_PERMISSIONS.read];
const STAFF_PERMS = [...READ, DISPATCH.update];
const MANAGER_PERMS = [...STAFF_PERMS, OUTCOME.update, MILESTONE.update];
const COORDINATOR_PERMS = [...READ, ...Object.values(OUTCOME)];
const actor = (permissions: readonly string[]): ShippingActor => ({
  can: (code) => permissions.includes(code),
});
const STAFF = actor(STAFF_PERMS);
const MANAGER = actor(MANAGER_PERMS);
const COORDINATOR = actor(COORDINATOR_PERMS);
const VIEW_ONLY = actor(READ);
const ADMIN = actor([...MANAGER_PERMS, ...COORDINATOR_PERMS]);

const gate = (patch: Partial<LoadGateState> = {}): LoadGateState => ({
  status: "VEHICLE_BOOKED",
  shipmentCount: 2,
  driverName: "Lê Văn Xế",
  vehiclePlate: "51C-628.14",
  waybillNo: "SFC-HAN-261021-001-1",
  ...patch,
});
const codes = (g: LoadGateState, a: ShippingActor) =>
  allowedLoadActions(g, a).map(({ action }) => action.code);
const reason = (g: LoadGateState, a: ShippingActor, code: "handover" | "printPack") =>
  hasLoadAction(allowedLoadActions(g, a), code)?.disabledReason;

describe("LOAD_TRANSITIONS (BE LoadStatus)", () => {
  it("phủ đủ trạng thái; VEHICLE_BOOKED → DISPATCHED (không còn 'Bắt đầu xếp xe'); LOADING chỉ cho chuyến cũ", () => {
    expect(Object.keys(LOAD_TRANSITIONS).sort()).toEqual([...LOAD_STATUSES].sort());
    expect(LOAD_TRANSITIONS.PLANNED).toEqual(["VEHICLE_BOOKED", "CANCELLED"]);
    expect(LOAD_TRANSITIONS.VEHICLE_BOOKED).toEqual(["PLANNED", "DISPATCHED", "CANCELLED"]);
    expect(LOAD_TRANSITIONS.LOADING).toEqual(["DISPATCHED", "CANCELLED"]);
  });

  it("DISPATCHED và CANCELLED là trạng thái cuối", () => {
    expect(LOAD_TRANSITIONS.DISPATCHED).toEqual([]);
    expect(LOAD_TRANSITIONS.CANCELLED).toEqual([]);
  });
});

describe("allowedLoadActions — theo trạng thái, nhân viên kho (fulfillment-dispatch:UPDATE)", () => {
  it("PLANNED: chỉ đặt xe", () => {
    expect(codes(gate({ status: "PLANNED" }), STAFF)).toEqual(["book"]);
  });

  it("VEHICLE_BOOKED: in bộ chứng từ, xác nhận bàn giao, gỡ lô khỏi xe, đặt lại, huỷ đặt xe, nhập tài xế; không còn nhập / sửa mã vận đơn, không còn bắt đầu xếp / quét / dỡ", () => {
    expect(codes(gate(), STAFF)).toEqual([
      "printPack",
      "handover",
      "removeShipments",
      "book",
      "cancelBooking",
      "recordDriver",
    ]);
  });

  it("LOADING (chuyến cũ lúc triển khai): in bộ + xác nhận bàn giao được như xe đã đặt; không gỡ lô, không huỷ đặt xe", () => {
    expect(codes(gate({ status: "LOADING" }), STAFF)).toEqual([
      "printPack",
      "handover",
      "recordDriver",
    ]);
  });

  it("DISPATCHED / CANCELLED: không còn thao tác nào (trừ xem lại bản sao bộ chứng từ)", () => {
    expect(codes(gate({ status: "DISPATCHED" }), STAFF)).toEqual(["viewPack"]);
    expect(codes(gate({ status: "CANCELLED" }), STAFF)).toEqual([]);
  });

  it("trạng thái lạ (BE thêm sau) → không mở thao tác nào, kể cả quản lý", () => {
    expect(codes(gate({ status: "UNKNOWN" }), MANAGER)).toEqual([]);
  });

  it("huỷ đặt xe đưa VEHICLE_BOOKED về PLANNED; xác nhận bàn giao sang DISPATCHED", () => {
    const booked = allowedLoadActions(gate(), STAFF);
    expect(hasLoadAction(booked, "cancelBooking")?.action.targetStatus).toBe("PLANNED");
    expect(hasLoadAction(booked, "handover")?.action.targetStatus).toBe("DISPATCHED");
  });

  it("'Gỡ lô khỏi xe' chỉ ở xe đã đặt (trước bàn giao), cần fulfillment-dispatch:UPDATE", () => {
    expect(codes(gate(), VIEW_ONLY)).not.toContain("removeShipments");
    for (const status of ["PLANNED", "LOADING", "DISPATCHED", "CANCELLED"] as const) {
      expect(codes(gate({ status }), STAFF)).not.toContain("removeShipments");
    }
  });
});

describe("allowedLoadActions — quản lý kho", () => {
  it("không còn huỷ có kiểm soát / xác nhận dỡ không quét ở mọi trạng thái (SPEC 04/12/2026 §2.2)", () => {
    for (const status of LOAD_STATUSES) {
      const all = codes(gate({ status }), MANAGER);
      expect(all).not.toContain("controlledCancel");
      expect(all).not.toContain("overrideUnload");
      expect(all).not.toContain("unload");
      expect(all).not.toContain("scan");
      expect(all).not.toContain("startLoading");
    }
  });

  it("DISPATCHED: chỉ ghi mốc hành trình (BR-36); không còn sửa mã vận đơn", () => {
    expect(codes(gate({ status: "DISPATCHED" }), MANAGER)).toEqual(["viewPack", "recordMilestone"]);
  });
});

describe("allowedLoadActions — mã vận đơn là chỉ đọc (NC-2)", () => {
  it("không còn thao tác nhập / sửa mã vận đơn ở bất kỳ trạng thái nào, kể cả quản lý kho / admin", () => {
    for (const status of LOAD_STATUSES) {
      for (const who of [STAFF, MANAGER, ADMIN]) {
        const all = codes(gate({ status }), who);
        expect(all).not.toContain("recordWaybill");
        expect(all).not.toContain("correctWaybill");
      }
    }
  });

  it("xe đã rời kho: nhân viên kho không có thao tác; điều phối chỉ ghi kết quả giao", () => {
    const dispatched = gate({ status: "DISPATCHED" });
    expect(codes(dispatched, STAFF)).toEqual(["viewPack"]);
    expect(codes(dispatched, COORDINATOR)).toEqual(["recordOutcome"]);
  });
});

describe("allowedLoadActions — nhập tài xế (WF4-DRIVER, BE PR #316)", () => {
  it("VEHICLE_BOOKED và LOADING, cần fulfillment-dispatch:UPDATE; không ở PLANNED / DISPATCHED / CANCELLED", () => {
    for (const status of ["VEHICLE_BOOKED", "LOADING"] as const) {
      expect(codes(gate({ status }), STAFF)).toContain("recordDriver");
      expect(codes(gate({ status }), VIEW_ONLY)).not.toContain("recordDriver");
    }
    for (const status of ["PLANNED", "DISPATCHED", "CANCELLED"] as const) {
      expect(codes(gate({ status }), MANAGER)).not.toContain("recordDriver");
    }
  });
});

describe("allowedLoadActions — mốc hành trình (docs 09 §4.5, BR-36)", () => {
  const dispatched = { status: "DISPATCHED" as const };
  const entry = (milestone: "PICKED_UP" | "IN_TRANSIT") => ({
    milestone,
    reportedAt: "2026-12-02T03:00:00Z",
  });

  it("chỉ chuyến đã rời kho, cần fulfillment-tracking-milestones:UPDATE (Quản lý kho), không theo vai trò", () => {
    expect(codes(gate(dispatched), MANAGER)).toContain("recordMilestone");
    expect(codes(gate(dispatched), ADMIN)).toContain("recordMilestone");
    // Nhân viên kho (chỉ dispatch:UPDATE) và chỉ-xem không ghi mốc
    expect(codes(gate(dispatched), STAFF)).not.toContain("recordMilestone");
    expect(codes(gate(dispatched), VIEW_ONLY)).not.toContain("recordMilestone");
    for (const status of ["PLANNED", "VEHICLE_BOOKED", "LOADING", "CANCELLED"] as const) {
      expect(codes(gate({ status }), MANAGER)).not.toContain("recordMilestone");
    }
  });

  it("mỗi loại mốc một lần: còn mốc chưa ghi thì còn nút; đủ hai mốc thì hết nút", () => {
    expect(
      codes(gate({ ...dispatched, trackingMilestones: [entry("PICKED_UP")] }), MANAGER),
    ).toContain("recordMilestone");
    expect(
      codes(
        gate({ ...dispatched, trackingMilestones: [entry("PICKED_UP"), entry("IN_TRANSIT")] }),
        MANAGER,
      ),
    ).not.toContain("recordMilestone");
  });
});

describe("allowedLoadActions — gate theo mã quyền, không theo vai trò", () => {
  it("điều phối (chỉ quyền kết quả giao) chỉ có lối tắt ghi kết quả giao ở xe đã bàn giao; chỉ-xem không có gì", () => {
    for (const status of LOAD_STATUSES) {
      expect(codes(gate({ status }), VIEW_ONLY)).toEqual([]);
      expect(codes(gate({ status }), COORDINATOR)).toEqual(
        status === "DISPATCHED" ? ["recordOutcome"] : [],
      );
    }
  });

  it("quyền fulfillment-shipments:UPDATE cũ không còn tác dụng", () => {
    expect(codes(gate(), actor([...READ, "fulfillment-shipments:UPDATE"]))).toEqual([]);
  });
});

describe("allowedLoadActions — in bộ chứng từ (BE 409 LOAD_*_MISSING, LABEL_REPRINT_NEEDED)", () => {
  it("đủ tài xế, biển số, mã vận đơn → mở", () => {
    expect(reason(gate(), STAFF, "printPack")).toBeUndefined();
  });

  it("thiếu một trong ba, hoặc còn thùng cần in lại nhãn → khoá có lý do", () => {
    for (const patch of [
      { driverName: undefined },
      { vehiclePlate: undefined },
      { waybillNo: undefined },
      { missingForPack: ["REPRINT"] },
    ]) {
      expect(reason(gate(patch), STAFF, "printPack")).toMatch(/thiếu thông tin/);
    }
  });
});

describe("allowedLoadActions — xem lại bộ chứng từ sau bàn giao (BE in bản sao)", () => {
  it("DISPATCHED: cần fulfillment-dispatch:UPDATE như in bộ; không khoá dù thiếu tài xế / biển số / mã vận đơn / nhãn", () => {
    const bare = gate({
      status: "DISPATCHED",
      driverName: undefined,
      vehiclePlate: undefined,
      waybillNo: undefined,
      missingForPack: ["REPRINT"],
    });
    expect(codes(bare, STAFF)).toContain("viewPack");
    expect(
      hasLoadAction(allowedLoadActions(bare, STAFF), "viewPack")?.disabledReason,
    ).toBeUndefined();
    expect(codes(bare, VIEW_ONLY)).not.toContain("viewPack");
    expect(codes(bare, COORDINATOR)).not.toContain("viewPack");
  });

  it("chỉ ở DISPATCHED; không có 'In bộ chứng từ' / 'Xác nhận bàn giao' ở đó", () => {
    for (const status of ["PLANNED", "VEHICLE_BOOKED", "LOADING", "CANCELLED"] as const)
      expect(codes(gate({ status }), MANAGER)).not.toContain("viewPack");
    const after = codes(gate({ status: "DISPATCHED" }), MANAGER);
    expect(after).not.toContain("printPack");
    expect(after).not.toContain("handover");
  });
});

describe("allowedLoadActions — xác nhận bàn giao (BR-18, BR-37)", () => {
  const printed = { documentPack: documentPack() };

  it("bộ đã in còn khớp, đủ thông tin, không đơn bị chặn → mở", () => {
    expect(reason(gate(printed), STAFF, "handover")).toBeUndefined();
  });

  it("khoá có lý do khi chưa có lô, chưa in bộ, hoặc bộ đã đổi sau lần in", () => {
    expect(reason(gate({ ...printed, shipmentCount: 0 }), STAFF, "handover")).toMatch(/chưa có lô/);
    expect(reason(gate(), STAFF, "handover")).toMatch(/Chưa in bộ chứng từ/);
    expect(
      reason(gate({ documentPack: documentPack({ current: false }) }), STAFF, "handover"),
    ).toMatch(/Chuyến đã đổi — in lại/);
  });

  it("còn đơn chưa được phép đi (handoverWarnings) → khoá, không để BE từ chối cả xe", () => {
    const warned = gate({ ...printed, handoverWarnings: [blockedOrder()] });
    expect(reason(warned, STAFF, "handover")).toMatch(/chưa được phép đi/);
    // Hết chặn (BE bỏ danh sách khi rỗng) thì nút mở
    expect(reason(gate({ ...printed, handoverWarnings: [] }), STAFF, "handover")).toBeUndefined();
  });

  it("thiếu tài xế / biển số / mã vận đơn → khoá (BE 409 LOAD_*_MISSING)", () => {
    expect(reason(gate({ ...printed, waybillNo: undefined }), STAFF, "handover")).toMatch(
      /thiếu thông tin/,
    );
  });
});

describe("loadNoActionReason", () => {
  it("nói đúng vì sao không có nút", () => {
    expect(loadNoActionReason({ status: "DISPATCHED" })).toMatch(/Đã bàn giao/);
    expect(loadNoActionReason({ status: "CANCELLED" })).toMatch(/huỷ/);
    expect(loadNoActionReason({ status: "PLANNED" })).toMatch(/Chưa đặt xe/);
    expect(loadNoActionReason({ status: "VEHICLE_BOOKED" })).toMatch(/in bộ chứng từ bàn giao/);
    expect(loadNoActionReason({ status: "LOADING" })).toMatch(/chỉ có quyền xem/);
  });
});

describe("SHIPMENT_TRANSITIONS + allowedOutcomes (docs 09 §5, BR-02)", () => {
  it("HANDED_OVER → giao / thất bại; thất bại → giao lại / hoàn; còn lại là cuối", () => {
    expect(SHIPMENT_TRANSITIONS.HANDED_OVER).toEqual(["DELIVERED", "DELIVERY_FAILED"]);
    expect(SHIPMENT_TRANSITIONS.DELIVERY_FAILED).toEqual(["DELIVERED", "RETURNED"]);
    for (const terminal of ["DELIVERED", "RETURNED", "CANCELLED"] as const) {
      expect(SHIPMENT_TRANSITIONS[terminal]).toEqual([]);
    }
  });

  it("delivery-outcomes:APPROVE ghi đã giao / thất bại / hoàn; chỉ :UPDATE thì không ghi gì, kể cả hoàn hàng (WF-05 Q-7, F-6); không có quyền nào thì không ghi gì", () => {
    expect(allowedOutcomes({ status: "HANDED_OVER" }, COORDINATOR)).toEqual([
      "DELIVERED",
      "DELIVERY_FAILED",
    ]);
    expect(allowedOutcomes({ status: "DELIVERY_FAILED" }, COORDINATOR)).toEqual([
      "DELIVERED",
      "RETURNED",
    ]);
    // BO-05: trước đây UPDATE một mình ghi được RETURNED (BE nay 403) — đóng hẳn phần hàng + tính tiền, cần APPROVE
    expect(allowedOutcomes({ status: "DELIVERY_FAILED" }, MANAGER)).toEqual([]);
    expect(allowedOutcomes({ status: "HANDED_OVER" }, MANAGER)).toEqual([]);
    expect(allowedOutcomes({ status: "HANDED_OVER" }, STAFF)).toEqual([]);
    expect(allowedOutcomes({ status: "HANDED_OVER" }, ADMIN)).toEqual([
      "DELIVERED",
      "DELIVERY_FAILED",
    ]);
  });

  it("lô chưa bàn giao / đã kết thúc / thiếu quyền → không có kết quả nào, kèm lý do", () => {
    expect(allowedOutcomes({ status: "READY_TO_DISPATCH" }, COORDINATOR)).toEqual([]);
    expect(allowedOutcomes({ status: "DELIVERED" }, COORDINATOR)).toEqual([]);
    expect(allowedOutcomes({ status: "UNKNOWN" }, ADMIN)).toEqual([]);
    expect(allowedOutcomes({ status: "HANDED_OVER" }, actor(READ))).toEqual([]);
    // APPROVE mà thiếu UPDATE → endpoint từ chối (BE @RequiresPermission UPDATE)
    expect(allowedOutcomes({ status: "HANDED_OVER" }, actor([...READ, OUTCOME.approve]))).toEqual(
      [],
    );
    // Lô chưa bàn giao: không câu giải thích (trạng thái đầu trang đã đủ)
    expect(noOutcomeReason({ status: "READY_TO_DISPATCH" }, COORDINATOR)).toBeNull();
    expect(noOutcomeReason({ status: "DELIVERED" }, COORDINATOR)).toMatch(/cuối/);
    expect(noOutcomeReason({ status: "HANDED_OVER" }, STAFF)).toMatch(/chỉ có quyền xem/);
    expect(noOutcomeReason({ status: "HANDED_OVER" }, MANAGER)).toMatch(/phê duyệt/);
  });
});
