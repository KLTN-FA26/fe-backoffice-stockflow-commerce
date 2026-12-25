import { describe, expect, it } from "vitest";

import { CARTON_STATUSES, STOCK_PACKAGE_PERMISSIONS } from "@/constants";
import { CARTON_TRANSITIONS } from "@/lib/domain/lifecycle";

import { IDENTITIES, type TestIdentity } from "./__fixtures__/render";
import {
  OTHER_STARTER_ID,
  PRINT_SET,
  STARTER_ID,
  allLabeledSession,
  allPrintedSession,
  apiCarton,
  apiSession,
  checkedCarton,
  labeledCarton,
  printedCarton,
  startedSession,
} from "./__fixtures__/carton-check";
import { toCartonCheckSession } from "./carton-check-api";
import {
  cartonActions,
  cartonCheckAccess,
  cartonPhase,
  cartonsWithoutLabel,
  printableCartons,
  printSetStep,
  stationActions,
  allHandedOver,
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

  it("BE-1 (04/12/2026): To Check → Labeled ('Đã kiểm thùng') / Removed; Checked chỉ còn trong lịch sử, vẫn → Labeled / Removed", () => {
    expect(CARTON_TRANSITIONS["To Check"]).toEqual(["Labeled", "Removed"]);
    expect(CARTON_TRANSITIONS.Checked).toEqual(["Labeled", "Removed"]);
  });

  it("Labeled chỉ → Removed (thùng hư hỏng, khi chưa thuộc shipment); Removed là terminal", () => {
    expect(CARTON_TRANSITIONS.Labeled).toEqual(["Removed"]);
    expect(CARTON_TRANSITIONS.Removed).toEqual([]);
  });

  it("không ai quay lại: Labeled không về To Check / Checked", () => {
    expect(CARTON_TRANSITIONS.Labeled).not.toContain("To Check");
    expect(CARTON_TRANSITIONS.Labeled).not.toContain("Checked");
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
  it("phiên Pending + NV kho (packing:UPDATE): bắt đầu được; chưa in bộ mẫu in / Đã kiểm thùng / thử quét được", () => {
    const access = cartonCheckAccess(session(apiSession()), actorOf(IDENTITIES.warehouseStaff));
    expect(access).toMatchObject({
      canStart: true,
      canWork: false,
      canReprint: false,
      canPrintSet: false,
      canTryScan: false,
    });
  });

  it("phiên In Progress do chính mình bắt đầu: làm việc được, không phải 'bị chiếm'", () => {
    const access = cartonCheckAccess(session(startedSession()), actorOf(IDENTITIES.warehouseStaff));
    expect(access).toMatchObject({
      isOwner: true,
      canStart: false,
      canWork: true,
      canReprint: true,
      canPrintSet: true,
      canTryScan: true,
      takenByOther: false,
      managerAssist: false,
    });
  });

  it("phiên do người khác bắt đầu: NV kho chỉ xem (takenByOther), không Đã kiểm thùng, không in lại — nhưng VẪN in bộ mẫu in được (BE print-set không kiểm chủ)", () => {
    const access = cartonCheckAccess(
      session(startedSession()),
      actorOf(IDENTITIES.warehouseStaff, OTHER_STARTER_ID),
    );
    expect(access).toMatchObject({
      canWork: false,
      canReprint: false,
      canPrintSet: true,
      canTryScan: true,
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

  it("phiên Completed: không còn thao tác kiểm / in bộ mẫu in, nhưng người bắt đầu / quản lý kho vẫn in lại nhãn được; vẫn thử quét được", () => {
    const done = session(startedSession({ status: "COMPLETED" }));
    expect(cartonCheckAccess(done, actorOf(IDENTITIES.warehouseStaff))).toMatchObject({
      canWork: false,
      canPrintSet: false,
      canTryScan: true,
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
      canPrintSet: false,
      canTryScan: false,
    });
  });

  it("điều phối đơn (không có quyền kiểm thùng) và QC chỉ xem; không bắt đầu được", () => {
    for (const identity of [IDENTITIES.orderCoordinator, IDENTITIES.qcStaff]) {
      const access = cartonCheckAccess(session(apiSession()), actorOf(identity));
      expect(access).toMatchObject({
        canPack: false,
        canStart: false,
        canWork: false,
        canPrintSet: false,
      });
    }
  });

  it("thử quét (chỉ đọc) cần fulfillment-packages:READ, không cần quyền ghi", () => {
    const readOnly: TestIdentity = { permissions: ["fulfillment-packages:READ"] };
    expect(cartonCheckAccess(session(startedSession()), actorOf(readOnly)).canTryScan).toBe(true);
    expect(
      cartonCheckAccess(session(startedSession()), actorOf({ permissions: [] })).canTryScan,
    ).toBe(false);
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

  it("Checked (lịch sử) chưa có nhãn: chỉ loại thùng; đã phát nhãn: in được, in lại được", () => {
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

  it("trạng thái hiển thị (BE-1): Chưa kiểm / Đã kiểm / Cần in lại nhãn; thùng loại không có (dùng 'Đã loại')", () => {
    const phase = (dto: ReturnType<typeof apiCarton>) =>
      cartonPhase(required(toCartonCheckSession(startedSession({ cartons: [dto] })).cartons[0]));
    expect(phase(apiCarton())).toBe("toCheck");
    expect(phase(printedCarton())).toBe("toCheck");
    // Checked của luồng quét cũ chỉ còn trong lịch sử: chưa qua "Đã kiểm thùng" → vẫn "Chưa kiểm"
    expect(phase(checkedCarton())).toBe("toCheck");
    expect(phase(labeledCarton())).toBe("checked");
    // Vừa tạo nhãn, chưa in lần nào → "Cần in nhãn", chưa phải in LẠI
    expect(phase(printedCarton({ needsReprint: true, labelPrintedAt: undefined }))).toBe(
      "needsPrint",
    );
    expect(phase(printedCarton({ labelVersion: 2, needsReprint: true }))).toBe("needsReprint");
    expect(phase(labeledCarton({ needsReprint: true }))).toBe("needsReprint");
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
  it("vẫn loại thùng hỏng được; `held` bật để nút In bộ mẫu in / In nhãn / Đã kiểm thùng tắt", () => {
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

describe("Mẫu in ở góc phải trên — bước 1 / 2 / 2b / 3 (anh chốt 05/12/2026)", () => {
  const staff = actorOf(IDENTITIES.warehouseStaff);
  const ALL: Parameters<typeof stationActions>[2] = {
    waitingPick: false,
    canPlanLoad: true,
    canOpenOrder: true,
    canOpenShipment: true,
    canOpenPicking: true,
  };
  const READY = {
    shipmentId: "shp-2",
    code: "SO-20261010-000431-S2",
    status: "READY_TO_DISPATCH" as const,
    packageCount: 2,
    partial: false,
    readyAt: "2026-10-10T03:20:00Z",
  };
  const actionsOf = (dto: CartonCheckSessionDto, context = ALL, actor = staff) => {
    const view = session(dto);
    return stationActions(view, cartonCheckAccess(view, actor), context);
  };
  const completed = () => {
    const base = allLabeledSession();
    return {
      ...base,
      status: "COMPLETED",
      completedAt: "2026-10-10T03:20:00Z",
      shipments: [READY],
      cartons: base.cartons.map((c) => ({ ...c, shipmentId: READY.shipmentId })),
    } satisfies CartonCheckSessionDto;
  };

  it("Pending: nút chính là Bắt đầu kiểm thùng; chưa lấy hàng xong thì không có", () => {
    expect(printSetStep(session(apiSession()))).toBeNull();
    expect(actionsOf(apiSession()).primary).toBe("start");
    expect(actionsOf(apiSession(), { ...ALL, waitingPick: true }).primary).toBeNull();
  });

  it("bước 1 — chưa tạo mẫu in: nút chính '＋ Tạo mẫu in'", () => {
    const dto = startedSession({ cartons: [printedCarton({ labelPrintedAt: undefined })] });
    expect(printSetStep(session(dto))).toBe("create");
    expect(actionsOf(dto).primary).toBe("createSet");
    expect(actionsOf(dto).menu).not.toContain("printSet");
  });

  it("bước 2 — đã tạo: 'In nhãn thùng'; ▾ Xem, Tải, in nhãn, Lịch sử in, Tạo lại (tắt); Về đơn là nút riêng", () => {
    const model = actionsOf(allPrintedSession());
    expect(printSetStep(session(allPrintedSession()))).toBe("print");
    expect(model.primary).toBe("printSet");
    expect(model.menu.slice(0, 5)).toEqual([
      "viewSet",
      "downloadSet",
      "printLabels",
      "printHistory",
      "recreateSet",
    ]);
    expect(model.menu).not.toContain("printSheet");
    expect(model.menu).not.toContain("downloadSheet");
    expect(model.recreateDisabled).toBe(true);
    expect(model.backToOrder).toBe(true);
    expect(model.planLoad).toBe(false);
  });

  it("bước 2b — đã cũ: nút chính 'Tạo lại nhãn thùng'", () => {
    const dto = { ...allPrintedSession(), printSetStale: true, printSetCreated: null };
    expect(printSetStep(session(dto))).toBe("recreate");
    const model = actionsOf(dto);
    expect(model.primary).toBe("recreateSet");
    expect(model.menu).not.toContain("recreateSet");
    expect(model.menu).not.toContain("printSet");
  });

  it("bước 3 — đã kiểm thùng: 'Lập kế hoạch xếp xe' và 'Về đơn' là nút riêng; nút chia vẫn là 'In nhãn thùng' + ▾ PDF", () => {
    const model = actionsOf(completed());
    expect(printSetStep(session(completed()))).toBe("done");
    expect(model.planLoad).toBe(true);
    expect(model.backToOrder).toBe(true);
    expect(model.primary).toBe("printSet");
    expect(model.readyShipment?.shipmentId).toBe(READY.shipmentId);
    expect(model.menu.slice(0, 5)).toEqual([
      "viewSet",
      "downloadSet",
      "printLabels",
      "printHistory",
      "openShipment",
    ]);
    expect(model.menu).not.toContain("recreateSet");
  });

  it("bước 3 không có quyền lập kế hoạch: không có nút lập kế hoạch, nút chia giữ nguyên", () => {
    const model = actionsOf(completed(), { ...ALL, canPlanLoad: false });
    expect(model.planLoad).toBe(false);
    expect(model.primary).toBe("printSet");
  });

  it("sau bàn giao: In / Xem / Tải vẫn hiện nhưng tắt (handedOver); thùng đã bàn giao không in nhãn", () => {
    const handed = { ...completed(), shipments: [{ ...READY, status: "DELIVERED" as const }] };
    const done = session(handed);
    expect(cartonCheckAccess(done, staff).canPrintSet).toBe(false);
    expect(printableCartons(done)).toEqual([]);
    expect(allHandedOver(done)).toBe(true);
    const model = actionsOf(handed);
    expect(model.handedOver).toBe(true);
    expect(model.primary).toBe("printSet");
    expect(model.menu).toEqual(expect.arrayContaining(["viewSet", "downloadSet"]));
    expect(model.planLoad).toBe(false);
    expect(model.menu).not.toContain("openShipment");
    const carton = required(done.cartons[0]);
    expect(cartonActions(carton, done, cartonCheckAccess(done, staff)).print).toBe(false);
    expect(allHandedOver(session(completed()))).toBe(false);
  });

  it("chỉ quyền xem (không packing:UPDATE): không có nút tạo / in mẫu in", () => {
    const viewer = actorOf({
      permissions: ["fulfillment-packages:READ", "fulfillment-packing:READ"],
    });
    const model = actionsOf(allPrintedSession(), ALL, viewer);
    expect(model.primary).toBeNull();
    expect(model.menu).not.toContain("printSet");
    expect(model.menu).toContain("printHistory");
  });

  it("lịch sử in chỉ hiện khi đã in ít nhất một lần", () => {
    expect(actionsOf(startedSession()).menu).not.toContain("printHistory");
    expect(
      actionsOf({ ...allPrintedSession(), printSetHistory: [PRINT_SET, PRINT_SET] }).menu,
    ).toContain("printHistory");
  });
});
