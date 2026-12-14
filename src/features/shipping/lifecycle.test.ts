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
import { loadShipment } from "./__fixtures__/load";
import { allowedLoadActions, hasLoadAction } from "./lifecycle";
import { loadNoActionReason } from "./load-no-action-reason";
import { canRecordOnBehalf, noOutcomeReason } from "./shipment-lifecycle";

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
  status: "ASSIGNED",
  shipmentCount: 2,
  driverName: "Lê Văn Xế",
  vehiclePlate: "51C-628.14",
  ...patch,
});
const codes = (g: LoadGateState, a: ShippingActor) =>
  allowedLoadActions(g, a).map(({ action }) => action.code);
const reason = (g: LoadGateState, a: ShippingActor, code: "handover" | "printPack") =>
  hasLoadAction(allowedLoadActions(g, a), code)?.disabledReason;

describe("LOAD_TRANSITIONS (BE LoadStatus, docs 09 §5.2 — XR-2)", () => {
  it("phủ đủ trạng thái; PLANNED → ASSIGNED → DISPATCHED → COMPLETED; bỏ phân xe ASSIGNED → PLANNED", () => {
    expect(Object.keys(LOAD_TRANSITIONS).sort()).toEqual([...LOAD_STATUSES].sort());
    expect(LOAD_TRANSITIONS.PLANNED).toEqual(["ASSIGNED", "CANCELLED"]);
    expect(LOAD_TRANSITIONS.ASSIGNED).toEqual(["PLANNED", "DISPATCHED", "CANCELLED"]);
    expect(LOAD_TRANSITIONS.DISPATCHED).toEqual(["COMPLETED"]);
    expect(LOAD_TRANSITIONS.LOADING).toEqual(["DISPATCHED", "CANCELLED"]);
  });

  it("VEHICLE_BOOKED chỉ còn ở dữ liệu cũ (không chuyển tiếp); COMPLETED và CANCELLED là trạng thái cuối", () => {
    expect(LOAD_TRANSITIONS.VEHICLE_BOOKED).toEqual([]);
    expect(LOAD_TRANSITIONS.COMPLETED).toEqual([]);
    expect(LOAD_TRANSITIONS.CANCELLED).toEqual([]);
  });
});

describe("allowedLoadActions — theo trạng thái, nhân viên kho (fulfillment-dispatch:UPDATE)", () => {
  it("PLANNED: chỉ phân xe & tài xế (BR-49)", () => {
    expect(codes(gate({ status: "PLANNED" }), STAFF)).toEqual(["assign"]);
  });

  it("ASSIGNED: in bộ chứng từ, xác nhận bàn giao, gỡ lô khỏi xe, đổi xe / tài xế, bỏ phân xe", () => {
    expect(codes(gate(), STAFF)).toEqual([
      "printPack",
      "handover",
      "removeShipments",
      "reassign",
      "unassign",
    ]);
  });

  it("LOADING (chuyến cũ): in bộ + xác nhận bàn giao được; không gỡ lô, không đổi / bỏ phân xe", () => {
    expect(codes(gate({ status: "LOADING" }), STAFF)).toEqual(["printPack", "handover"]);
  });

  it("VEHICLE_BOOKED (dữ liệu cũ) / CANCELLED: không thao tác nào; DISPATCHED / COMPLETED chỉ xem lại bản sao bộ chứng từ", () => {
    expect(codes(gate({ status: "VEHICLE_BOOKED" }), STAFF)).toEqual([]);
    expect(codes(gate({ status: "CANCELLED" }), STAFF)).toEqual([]);
    expect(codes(gate({ status: "DISPATCHED" }), STAFF)).toEqual(["viewPack"]);
    expect(codes(gate({ status: "COMPLETED" }), STAFF)).toEqual(["viewPack"]);
  });

  it("trạng thái lạ (BE thêm sau) → không mở thao tác nào, kể cả quản lý", () => {
    expect(codes(gate({ status: "UNKNOWN" }), MANAGER)).toEqual([]);
  });

  it("phân xe PLANNED → ASSIGNED; bỏ phân xe ASSIGNED → PLANNED; xác nhận bàn giao sang DISPATCHED", () => {
    const planned = allowedLoadActions(gate({ status: "PLANNED" }), STAFF);
    expect(hasLoadAction(planned, "assign")?.action.targetStatus).toBe("ASSIGNED");
    const assigned = allowedLoadActions(gate(), STAFF);
    expect(hasLoadAction(assigned, "unassign")?.action.targetStatus).toBe("PLANNED");
    expect(hasLoadAction(assigned, "handover")?.action.targetStatus).toBe("DISPATCHED");
  });

  it("'Gỡ lô khỏi xe' chỉ ở chuyến đã phân xe (trước bàn giao), cần fulfillment-dispatch:UPDATE", () => {
    expect(codes(gate(), VIEW_ONLY)).not.toContain("removeShipments");
    for (const status of ["PLANNED", "LOADING", "DISPATCHED", "CANCELLED"] as const) {
      expect(codes(gate({ status }), STAFF)).not.toContain("removeShipments");
    }
  });
});

describe("allowedLoadActions — phân xe & tài xế (docs 09 BR-42, BR-49)", () => {
  it("không còn đặt xe / huỷ đặt xe / nhập tài xế / bắt đầu xếp / dỡ / huỷ có kiểm soát ở mọi trạng thái", () => {
    for (const status of LOAD_STATUSES) {
      const all = codes(gate({ status }), MANAGER);
      for (const gone of [
        "book",
        "cancelBooking",
        "recordDriver",
        "controlledCancel",
        "overrideUnload",
        "unload",
        "scan",
        "startLoading",
      ])
        expect(all).not.toContain(gone);
    }
  });

  it("phân / đổi / bỏ phân xe cần fulfillment-dispatch:UPDATE — chỉ-xem và điều phối không có", () => {
    for (const who of [VIEW_ONLY, COORDINATOR]) {
      expect(codes(gate({ status: "PLANNED" }), who)).not.toContain("assign");
      expect(codes(gate(), who)).not.toContain("reassign");
      expect(codes(gate(), who)).not.toContain("unassign");
    }
    expect(codes(gate(), ADMIN)).toEqual(expect.arrayContaining(["reassign", "unassign"]));
  });

  it("sau bàn giao / về kho / huỷ: không đổi được xe hay tài xế", () => {
    for (const status of ["DISPATCHED", "COMPLETED", "CANCELLED"] as const) {
      const all = codes(gate({ status }), ADMIN);
      expect(all).not.toContain("assign");
      expect(all).not.toContain("reassign");
      expect(all).not.toContain("unassign");
    }
  });
});

describe("allowedLoadActions — nhập thay mốc hành trình (docs 09 §4.5, GT-16, hợp đồng P4)", () => {
  const dispatched = { status: "DISPATCHED" as const };
  const at = "2026-12-02T03:00:00Z";
  const departed = { milestone: "DEPARTED" as const, recordedAt: at };
  const handedOver = loadShipment("SO-1-S1", [], { status: "HANDED_OVER" });

  it("chỉ chuyến đang giao, cần fulfillment-tracking-milestones:UPDATE (Quản lý kho), không theo vai trò", () => {
    expect(codes(gate(dispatched), MANAGER)).toEqual([
      "viewPack",
      "recordMilestone",
      "recordIncident",
    ]);
    expect(codes(gate(dispatched), ADMIN)).toContain("recordMilestone");
    expect(codes(gate(dispatched), STAFF)).not.toContain("recordMilestone");
    expect(codes(gate(dispatched), VIEW_ONLY)).not.toContain("recordMilestone");
    for (const status of ["PLANNED", "ASSIGNED", "LOADING", "COMPLETED", "CANCELLED"] as const) {
      expect(codes(gate({ status }), MANAGER)).not.toContain("recordMilestone");
    }
  });

  it("hết mốc làm được lúc này (đã rời kho, lô còn chờ kết quả đã tới nơi) → không còn nút", () => {
    const arrived = {
      milestone: "ARRIVED" as const,
      shipmentId: handedOver.shipmentId,
      recordedAt: at,
    };
    const state = { ...dispatched, shipments: [handedOver] };
    expect(codes(gate({ ...state, trackingMilestones: [departed] }), MANAGER)).toContain(
      "recordMilestone",
    );
    expect(
      codes(gate({ ...state, trackingMilestones: [departed, arrived] }), MANAGER),
    ).not.toContain("recordMilestone");
  });
});

describe("allowedLoadActions — ghi sự cố vận chuyển (BR-53, hợp đồng P5)", () => {
  it("chuyến đang giao / đã về kho, cần fulfillment-tracking-milestones:UPDATE", () => {
    for (const status of ["DISPATCHED", "COMPLETED"] as const) {
      expect(codes(gate({ status }), MANAGER)).toContain("recordIncident");
      expect(codes(gate({ status }), STAFF)).not.toContain("recordIncident");
      expect(codes(gate({ status }), COORDINATOR)).not.toContain("recordIncident");
    }
    for (const status of ["PLANNED", "ASSIGNED", "LOADING", "CANCELLED"] as const) {
      expect(codes(gate({ status }), MANAGER)).not.toContain("recordIncident");
    }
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

describe("allowedLoadActions — in bộ chứng từ (BR-23; BE 409 LOAD_NOT_ASSIGNED, LOAD_DRIVER_NOT_ELIGIBLE, LABEL_REPRINT_NEEDED)", () => {
  it("đã phân xe & tài xế → mở", () => {
    expect(reason(gate(), STAFF, "printPack")).toBeUndefined();
  });

  it("thiếu xe / tài xế, tài xế không còn hợp lệ, hoặc còn thùng cần in lại nhãn → khoá có lý do", () => {
    for (const patch of [
      { driverName: undefined },
      { vehiclePlate: undefined },
      { missingForPack: ["DRIVER_NOT_ELIGIBLE"] },
      { missingForPack: ["REPRINT"] },
    ]) {
      expect(reason(gate(patch), STAFF, "printPack")).toMatch(/thiếu thông tin/);
    }
  });

  it("mã cũ của BE (WAYBILL / DRIVER / PLATE) không còn chặn in", () => {
    expect(
      reason(gate({ missingForPack: ["WAYBILL", "DRIVER", "PLATE"] }), STAFF, "printPack"),
    ).toBeUndefined();
  });
});

describe("allowedLoadActions — xem lại bộ chứng từ sau bàn giao (BE in bản sao)", () => {
  it("DISPATCHED: cần fulfillment-dispatch:UPDATE như in bộ; không khoá dù thiếu xe / tài xế / nhãn", () => {
    const bare = gate({
      status: "DISPATCHED",
      driverName: undefined,
      vehiclePlate: undefined,
      missingForPack: ["REPRINT"],
    });
    expect(codes(bare, STAFF)).toContain("viewPack");
    expect(
      hasLoadAction(allowedLoadActions(bare, STAFF), "viewPack")?.disabledReason,
    ).toBeUndefined();
    expect(codes(bare, VIEW_ONLY)).not.toContain("viewPack");
    expect(codes(bare, COORDINATOR)).not.toContain("viewPack");
  });

  it("chỉ ở DISPATCHED / COMPLETED; không có 'In bộ chứng từ' / 'Xác nhận bàn giao' ở đó", () => {
    for (const status of ["PLANNED", "ASSIGNED", "LOADING", "CANCELLED"] as const)
      expect(codes(gate({ status }), MANAGER)).not.toContain("viewPack");
    const after = codes(gate({ status: "DISPATCHED" }), MANAGER);
    expect(after).not.toContain("printPack");
    expect(after).not.toContain("handover");
  });
});

describe("allowedLoadActions — xác nhận bàn giao (BR-18, BR-23, BR-37)", () => {
  const printed = { documentPack: documentPack() };

  it("bộ đã in còn khớp, đã phân xe, không đơn bị chặn → mở", () => {
    expect(reason(gate(printed), STAFF, "handover")).toBeUndefined();
  });

  it("khoá có lý do khi chưa có lô, chưa in bộ, hoặc bộ đã đổi sau lần in (vd đổi xe / tài xế)", () => {
    expect(reason(gate({ ...printed, shipmentCount: 0 }), STAFF, "handover")).toMatch(/chưa có lô/);
    expect(reason(gate(), STAFF, "handover")).toMatch(/Chưa in bộ chứng từ/);
    expect(
      reason(gate({ documentPack: documentPack({ current: false }) }), STAFF, "handover"),
    ).toMatch(/Chuyến đã đổi — in lại/);
  });

  it("còn đơn chưa được phép đi (handoverWarnings) → khoá, không để BE từ chối cả xe", () => {
    const warned = gate({ ...printed, handoverWarnings: [blockedOrder()] });
    expect(reason(warned, STAFF, "handover")).toMatch(/chưa được phép đi/);
    expect(reason(gate({ ...printed, handoverWarnings: [] }), STAFF, "handover")).toBeUndefined();
  });

  it("tài xế không còn hợp lệ → khoá (BE 409 LOAD_DRIVER_NOT_ELIGIBLE)", () => {
    expect(
      reason(gate({ ...printed, missingForPack: ["DRIVER_NOT_ELIGIBLE"] }), STAFF, "handover"),
    ).toMatch(/thiếu thông tin/);
  });
});

describe("loadNoActionReason", () => {
  it("nói đúng vì sao không có nút", () => {
    expect(loadNoActionReason({ status: "DISPATCHED" })).toMatch(/Đã bàn giao/);
    expect(loadNoActionReason({ status: "COMPLETED" })).toMatch(/về kho/);
    expect(loadNoActionReason({ status: "CANCELLED" })).toMatch(/huỷ/);
    expect(loadNoActionReason({ status: "PLANNED" })).toMatch(/Chưa phân xe/);
    expect(loadNoActionReason({ status: "ASSIGNED" })).toMatch(/in bộ chứng từ bàn giao/);
    expect(loadNoActionReason({ status: "LOADING" })).toMatch(/chỉ có quyền xem/);
  });
});

describe("SHIPMENT_TRANSITIONS + canRecordOnBehalf (docs 09 §5.1, BR-50, GT-16 — hợp đồng P5)", () => {
  it("HANDED_OVER → đã giao / đã giao, có ngoại lệ / thất bại; thất bại → sửa (đã giao / có ngoại lệ) hoặc hàng hoàn", () => {
    expect(SHIPMENT_TRANSITIONS.HANDED_OVER).toEqual([
      "DELIVERED",
      "DELIVERED_WITH_EXCEPTIONS",
      "DELIVERY_FAILED",
    ]);
    expect(SHIPMENT_TRANSITIONS.DELIVERY_FAILED).toEqual([
      "DELIVERED",
      "DELIVERED_WITH_EXCEPTIONS",
      "RETURNED",
    ]);
    for (const terminal of [
      "DELIVERED",
      "DELIVERED_WITH_EXCEPTIONS",
      "RETURNED",
      "CANCELLED",
    ] as const) {
      expect(SHIPMENT_TRANSITIONS[terminal]).toEqual([]);
    }
  });

  it("nhập thay cần delivery-outcomes:UPDATE + APPROVE, chỉ lô còn trên đường (mỗi lô ghi một lần)", () => {
    expect(canRecordOnBehalf({ status: "HANDED_OVER" }, COORDINATOR)).toBe(true);
    expect(canRecordOnBehalf({ status: "HANDED_OVER" }, ADMIN)).toBe(true);
    expect(canRecordOnBehalf({ status: "HANDED_OVER" }, MANAGER)).toBe(false);
    expect(canRecordOnBehalf({ status: "HANDED_OVER" }, STAFF)).toBe(false);
    expect(canRecordOnBehalf({ status: "HANDED_OVER" }, actor([...READ, OUTCOME.approve]))).toBe(
      false,
    );
    for (const status of [
      "READY_TO_DISPATCH",
      "DELIVERED",
      "DELIVERED_WITH_EXCEPTIONS",
      "DELIVERY_FAILED",
      "RETURNED",
      "CANCELLED",
      "UNKNOWN",
    ] as const) {
      expect(canRecordOnBehalf({ status }, ADMIN), status).toBe(false);
    }
  });

  it("không nhập thay được → lý do; lô chưa bàn giao không cần câu", () => {
    expect(noOutcomeReason({ status: "READY_TO_DISPATCH" }, COORDINATOR)).toBeNull();
    expect(noOutcomeReason({ status: "DELIVERED" }, COORDINATOR)).toMatch(/cuối/);
    expect(noOutcomeReason({ status: "DELIVERY_FAILED" }, COORDINATOR)).toMatch(/cuối/);
    expect(noOutcomeReason({ status: "HANDED_OVER" }, STAFF)).toMatch(/chỉ có quyền xem/);
    expect(noOutcomeReason({ status: "HANDED_OVER" }, MANAGER)).toMatch(/phê duyệt/);
  });
});
