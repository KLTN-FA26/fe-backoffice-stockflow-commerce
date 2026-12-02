import { describe, expect, it } from "vitest";

import { CARTON_STATUSES, STOCK_PACKAGE_PERMISSIONS } from "@/constants";
import { CARTON_TRANSITIONS } from "@/lib/domain/lifecycle";

import { IDENTITIES, type TestIdentity } from "./__fixtures__/render";
import {
  OTHER_STARTER_ID,
  STARTER_ID,
  allLabeledSession,
  apiCarton,
  apiSession,
  checkedCarton,
  labeledCarton,
  startedSession,
} from "./__fixtures__/carton-check";
import { toCartonCheckSession } from "./carton-check-api";
import {
  cartonActions,
  cartonCheckAccess,
  cartonPhase,
  cartonsWithoutLabel,
  printableCartons,
} from "./carton-check-lifecycle";

import type { CartonCheckSessionDto } from "./carton-check-types";
import type { FulfillmentActor } from "./lifecycle";

function actorOf(identity: TestIdentity, userId: string | null = STARTER_ID): FulfillmentActor {
  return { can: (code) => identity.permissions.includes(code), userId };
}

const session = (dto: CartonCheckSessionDto) => toCartonCheckSession(dto);
const required = <T>(value: T | undefined): T => {
  if (value === undefined) throw new Error("thiếu phần tử");
  return value;
};

describe("CARTON_TRANSITIONS (docs 08 §5.2; BE PackageStatus của 4C-6)", () => {
  it("mọi trạng thái thùng đều có trong bảng", () => {
    expect(Object.keys(CARTON_TRANSITIONS).sort()).toEqual([...CARTON_STATUSES].sort());
  });

  it("To Check → Checked / Removed; Checked → Labeled / Removed", () => {
    expect(CARTON_TRANSITIONS["To Check"]).toEqual(["Checked", "Removed"]);
    expect(CARTON_TRANSITIONS.Checked).toEqual(["Labeled", "Removed"]);
  });

  it("Labeled chỉ → Removed (thùng hư hỏng, khi chưa thuộc shipment); Removed là terminal", () => {
    expect(CARTON_TRANSITIONS.Labeled).toEqual(["Removed"]);
    expect(CARTON_TRANSITIONS.Removed).toEqual([]);
  });

  it("không có đường tắt: To Check không nhảy thẳng sang Labeled", () => {
    expect(CARTON_TRANSITIONS["To Check"]).not.toContain("Labeled");
  });
});

describe("cartonCheckAccess — canHandOver (docs 08 BR-12)", () => {
  const withHandOver = (permission: boolean): TestIdentity => ({
    permissions: [
      ...IDENTITIES.warehouseManager.permissions,
      ...(permission ? (["fulfillment-packing-assignment:UPDATE"] as const) : []),
    ],
  });

  it("chỉ khi phiên In Progress và có mã quyền giao phiên (không đọc tên vai trò)", () => {
    const granted = actorOf(withHandOver(true));
    expect(cartonCheckAccess(session(startedSession()), granted).canHandOver).toBe(true);
    expect(cartonCheckAccess(session(apiSession()), granted).canHandOver).toBe(false);
    expect(
      cartonCheckAccess(session(startedSession()), actorOf(withHandOver(false))).canHandOver,
    ).toBe(false);
    expect(
      cartonCheckAccess(session(startedSession({ status: "COMPLETED" })), granted).canHandOver,
    ).toBe(false);
  });
});

describe("cartonCheckAccess — BR-06: chỉ người bắt đầu phiên hoặc quản lý kho thao tác", () => {
  it("phiên Pending + NV kho (packing:UPDATE): bắt đầu được, chưa quét / hoàn tất được", () => {
    const access = cartonCheckAccess(session(apiSession()), actorOf(IDENTITIES.warehouseStaff));
    expect(access).toMatchObject({ canStart: true, canWork: false, canReprint: false });
  });

  it("phiên In Progress do chính mình bắt đầu: làm việc được, không phải 'bị chiếm'", () => {
    const access = cartonCheckAccess(session(startedSession()), actorOf(IDENTITIES.warehouseStaff));
    expect(access).toMatchObject({
      isOwner: true,
      canStart: false,
      canWork: true,
      canReprint: true,
      takenByOther: false,
      managerAssist: false,
    });
  });

  it("phiên do người khác bắt đầu: NV kho chỉ xem (takenByOther), không quét, không in lại", () => {
    const access = cartonCheckAccess(
      session(startedSession()),
      actorOf(IDENTITIES.warehouseStaff, OTHER_STARTER_ID),
    );
    expect(access).toMatchObject({
      canWork: false,
      canReprint: false,
      takenByOther: true,
      canRead: true,
    });
  });

  it("phiên do người khác bắt đầu: quản lý kho (packing:APPROVE) làm thay được", () => {
    const access = cartonCheckAccess(
      session(startedSession()),
      actorOf(IDENTITIES.warehouseManager, OTHER_STARTER_ID),
    );
    expect(access).toMatchObject({
      canWork: true,
      canReprint: true,
      takenByOther: false,
      managerAssist: true,
    });
  });

  it("phiên Completed: không còn thao tác kiểm, nhưng người bắt đầu / quản lý kho vẫn in lại nhãn được", () => {
    const done = session(startedSession({ status: "COMPLETED" }));
    expect(cartonCheckAccess(done, actorOf(IDENTITIES.warehouseStaff))).toMatchObject({
      canWork: false,
      canReprint: true,
    });
    expect(
      cartonCheckAccess(done, actorOf(IDENTITIES.warehouseStaff, OTHER_STARTER_ID)).canReprint,
    ).toBe(false);
    expect(
      cartonCheckAccess(done, actorOf(IDENTITIES.warehouseManager, OTHER_STARTER_ID)).canReprint,
    ).toBe(true);
  });

  it("phiên Cancelled: không thao tác nào", () => {
    const cancelled = session(startedSession({ status: "CANCELLED" }));
    expect(cartonCheckAccess(cancelled, actorOf(IDENTITIES.warehouseManager))).toMatchObject({
      canStart: false,
      canWork: false,
      canReprint: false,
    });
  });

  it("điều phối đơn (không có quyền kiểm thùng) và QC chỉ xem; không bắt đầu được", () => {
    for (const identity of [IDENTITIES.orderCoordinator, IDENTITIES.qcStaff]) {
      const access = cartonCheckAccess(session(apiSession()), actorOf(identity));
      expect(access).toMatchObject({ canPack: false, canStart: false, canWork: false });
    }
  });

  it("chưa đăng nhập (userId null) không bao giờ là người bắt đầu", () => {
    const access = cartonCheckAccess(
      session(startedSession()),
      actorOf(IDENTITIES.warehouseStaff, null),
    );
    expect(access.isOwner).toBe(false);
    expect(access.canWork).toBe(false);
  });

  it("in PDF nhãn cần fulfillment-packing:READ", () => {
    expect(
      cartonCheckAccess(session(apiSession()), actorOf(IDENTITIES.warehouseStaff)).canPrint,
    ).toBe(true);
    expect(cartonCheckAccess(session(apiSession()), actorOf(IDENTITIES.qcStaff)).canPrint).toBe(
      false,
    );
  });
});

describe("cartonActions — action-gating theo trạng thái thùng + quyền", () => {
  const owner = cartonCheckAccess(session(startedSession()), actorOf(IDENTITIES.warehouseStaff));
  const viewer = cartonCheckAccess(
    session(startedSession()),
    actorOf(IDENTITIES.warehouseStaff, OTHER_STARTER_ID),
  );
  const view = session(
    startedSession({
      shipments: [
        {
          shipmentId: "s-1",
          code: "SO-1-S1",
          status: "READY_TO_DISPATCH",
          packageCount: 1,
          partial: true,
        },
        {
          shipmentId: "s-2",
          code: "SO-1-S2",
          status: "HANDED_OVER",
          packageCount: 1,
          partial: false,
        },
      ],
    }),
  );
  const carton = (dto: ReturnType<typeof apiCarton>) => {
    const [first] = toCartonCheckSession(startedSession({ cartons: [dto] })).cartons;
    if (!first) throw new Error("thùng không parse được");
    return first;
  };

  it("To Check: chỉ loại thùng được; chưa có nhãn nên chưa in / in lại", () => {
    expect(cartonActions(carton(apiCarton()), view, owner)).toEqual({
      print: false,
      reprint: false,
      remove: true,
      reprintLpn: false,
    });
  });

  it("Checked chưa có nhãn: chỉ loại thùng; Checked đã phát nhãn (mục 6): in được, in lại được", () => {
    expect(cartonActions(carton(checkedCarton()), view, owner)).toMatchObject({
      print: false,
      reprint: false,
      remove: true,
    });
    expect(cartonActions(carton(checkedCarton({ labelVersion: 1 })), view, owner)).toMatchObject({
      print: true,
      reprint: true,
      remove: true,
    });
  });

  it("Labeled chưa vào shipment: in nhãn, in lại, loại thùng", () => {
    expect(cartonActions(carton(labeledCarton()), view, owner)).toEqual({
      print: true,
      reprint: true,
      remove: true,
      reprintLpn: false,
    });
  });

  it("Labeled đã vào shipment: không loại khỏi đơn (409 PACKAGE_SHIPPED); in lại chỉ khi shipment còn ở kho", () => {
    expect(cartonActions(carton(labeledCarton({ shipmentId: "s-1" })), view, owner)).toEqual({
      print: true,
      reprint: true,
      remove: false,
      reprintLpn: false,
    });
    expect(cartonActions(carton(labeledCarton({ shipmentId: "s-2" })), view, owner)).toMatchObject({
      reprint: false,
      remove: false,
    });
  });

  it("Removed là terminal: không thao tác nào", () => {
    expect(
      cartonActions(
        carton(apiCarton({ status: "REMOVED", removalReason: "DAMAGED" })),
        view,
        owner,
      ),
    ).toEqual({ print: false, reprint: false, remove: false, reprintLpn: false });
  });

  it("người không phải người bắt đầu (và không phải quản lý kho): không loại / in lại, vẫn in PDF nếu có packing:READ", () => {
    expect(cartonActions(carton(checkedCarton()), view, viewer)).toMatchObject({
      remove: false,
    });
    expect(cartonActions(carton(labeledCarton()), view, viewer)).toEqual({
      print: true,
      reprint: false,
      remove: false,
      reprintLpn: false,
    });
  });

  it("trạng thái lạ của BE → 'Unknown': không mở thao tác nào", () => {
    const unknown = carton(apiCarton({ status: "UNKNOWN" as never }));
    expect(unknown.status).toBe("Unknown");
    expect(cartonActions(unknown, view, owner)).toEqual({
      print: false,
      reprint: false,
      remove: false,
      reprintLpn: false,
    });
  });
});

describe("cartonsWithoutLabel / printableCartons / cartonPhase (mục 6, SPEC 02/12 §3)", () => {
  it("thùng chưa loại chưa có nhãn → nút 'In nhãn thùng mới'; in loạt: thùng có nhãn chưa vào shipment", () => {
    const mixed = session(
      startedSession({
        cartons: [
          checkedCarton(),
          apiCarton({ packageNo: 2, lpn: "LPN000002" }),
          apiCarton({
            packageNo: 3,
            lpn: "LPN000003",
            status: "REMOVED",
            removalReason: "DAMAGED",
          }),
          labeledCarton({ packageNo: 4, lpn: "LPN000004" }),
          labeledCarton({ packageNo: 5, lpn: "LPN000005", shipmentId: "s-1" }),
        ],
      }),
    );
    expect(cartonsWithoutLabel(mixed).map((c) => c.lpn)).toEqual(["LPN000001", "LPN000002"]);
    expect(printableCartons(mixed).map((c) => c.lpn)).toEqual(["LPN000004"]);
  });

  it("phiên đã phát nhãn hết: không còn thùng chưa có nhãn", () => {
    expect(cartonsWithoutLabel(session(allLabeledSession()))).toEqual([]);
  });

  it("5 trạng thái hiển thị: Chưa kiểm / Đã quét LPN / Đã kiểm / Đã in lại / Cần in lại nhãn", () => {
    const phase = (dto: ReturnType<typeof apiCarton>) =>
      cartonPhase(required(toCartonCheckSession(startedSession({ cartons: [dto] })).cartons[0]));
    expect(phase(apiCarton())).toBe("toCheck");
    expect(phase(checkedCarton())).toBe("lpnScanned");
    expect(phase(labeledCarton())).toBe("checked");
    expect(phase(labeledCarton({ labelVersion: 2, labelVerified: false }))).toBe("reprinted");
    expect(phase(labeledCarton({ needsReprint: true, labelVerified: false }))).toBe("needsReprint");
    expect(phase(apiCarton({ status: "REMOVED", removalReason: "DAMAGED" }))).toBeNull();
  });
});

describe("cartonActions — In lại nhãn LPN (docs 08 §6 'Nhãn LPN rách', 03 §4.1 bước 4)", () => {
  // Nhân viên kho có inventory-stock-packages:CREATE (BE StockPackageController — in / in lại nhãn thùng)
  const lpnPrinter: TestIdentity = {
    permissions: [...IDENTITIES.warehouseStaff.permissions, STOCK_PACKAGE_PERMISSIONS.create],
  };
  const view = session(
    startedSession({
      shipments: [
        {
          shipmentId: "s-1",
          code: "SO-1-S1",
          status: "READY_TO_DISPATCH",
          packageCount: 1,
          partial: false,
        },
        {
          shipmentId: "s-2",
          code: "SO-1-S2",
          status: "HANDED_OVER",
          packageCount: 1,
          partial: false,
        },
      ],
    }),
  );
  const carton = (dto: ReturnType<typeof apiCarton>) => {
    const [first] = toCartonCheckSession(startedSession({ cartons: [dto] })).cartons;
    if (!first) throw new Error("thùng không parse được");
    return first;
  };
  const access = (identity: TestIdentity, userId: string | null = STARTER_ID) =>
    cartonCheckAccess(session(startedSession()), actorOf(identity, userId));

  it("thùng đã lấy còn ở kho — To Check, Checked, Labeled chưa / đang chờ bàn giao: in lại được", () => {
    const printer = access(lpnPrinter);
    expect(cartonActions(carton(apiCarton()), view, printer).reprintLpn).toBe(true);
    expect(cartonActions(carton(checkedCarton()), view, printer).reprintLpn).toBe(true);
    expect(cartonActions(carton(labeledCarton()), view, printer).reprintLpn).toBe(true);
    expect(
      cartonActions(carton(labeledCarton({ shipmentId: "s-1" })), view, printer).reprintLpn,
    ).toBe(true);
  });

  it("không phải người bắt đầu phiên vẫn in lại được nhãn LPN (quyền in nhãn thùng, không phải quyền phiên)", () => {
    expect(
      cartonActions(carton(apiCarton()), view, access(lpnPrinter, OTHER_STARTER_ID)).reprintLpn,
    ).toBe(true);
  });

  it("đã bàn giao (shipment rời kho), đã loại, hoặc thiếu inventory-stock-packages:CREATE: không in lại", () => {
    const printer = access(lpnPrinter);
    expect(
      cartonActions(carton(labeledCarton({ shipmentId: "s-2" })), view, printer).reprintLpn,
    ).toBe(false);
    expect(
      cartonActions(
        carton(apiCarton({ status: "REMOVED", removalReason: "DAMAGED" })),
        view,
        printer,
      ).reprintLpn,
    ).toBe(false);
    expect(
      cartonActions(carton(apiCarton()), view, access(IDENTITIES.warehouseStaff)).reprintLpn,
    ).toBe(false);
  });
});

describe("đơn đang treo (WF4-K2, docs 08 §6; SPEC 02/12 §1.4)", () => {
  it("vẫn quét, loại thùng hỏng được; `held` bật để ô quét nhãn khoá và nút In nhãn tắt", () => {
    const held = session(
      apiSession({
        status: "IN_PROGRESS",
        startedBy: STARTER_ID,
        holdReason: "ADDRESS",
        cartons: [checkedCarton()],
      }),
    );
    const access = cartonCheckAccess(held, actorOf(IDENTITIES.warehouseStaff));
    expect(access).toMatchObject({ held: true, canWork: true });
    expect(cartonActions(required(held.cartons[0]), held, access).remove).toBe(true);
  });

  it("phiên mở lại để thay thùng của chuyến đã huỷ (RTM-RTDCANCEL): BE không gửi holdReason nên không bị tắt", () => {
    const replacement = session(
      apiSession({ status: "IN_PROGRESS", startedBy: STARTER_ID, cartons: [checkedCarton()] }),
    );
    expect(cartonCheckAccess(replacement, actorOf(IDENTITIES.warehouseStaff)).held).toBe(false);
  });
});
