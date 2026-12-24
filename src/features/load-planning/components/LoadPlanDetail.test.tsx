import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  LOAD_PLAN_ERROR_MESSAGES as ERRORS,
  LOAD_PLAN_PRINT_LABELS,
  LOAD_PLANNING_LABELS,
  UI_LABELS,
} from "@/constants";
import { PERMISSION_UI } from "@/constants/permissions";
import { ApiError } from "@/lib/api/error";
import { api } from "@/lib/api/client";

import { LAYOUT_PICKUP_KIT } from "../__fixtures__/layouts";
import {
  PLAN_ID,
  PREVIEW_ID,
  SHIPMENT_ID,
  VEHICLE_TYPE_ID,
  candidateFixture,
  planFixture,
  planWithUnplaced,
  previewFixture,
  unplacedParcel,
  vehicleOfLayout,
} from "../__fixtures__/plans";
import {
  LOAD_PLAN_ACTORS as ACTORS,
  mockLoadPlanApi,
  planAction,
  renderLoadPlanScreen,
} from "../__fixtures__/render-plan";
import { loadPlanErrorMessage } from "../errors";
import { LoadPlanDetail } from "./LoadPlanDetail";

import type { TestActor } from "../__fixtures__/render-plan";
import type { PlanDetail, PlanPreview } from "../plan-types";

// jsdom không có WebGL: hộp 3D thay bằng nhãn xe (hình học cảnh đã test ở lib/scene.test.ts)
vi.mock("./viewer/VehicleViewer", () => ({
  VehicleViewer: ({ layout }: { layout: { seq: number; code: string; boxes: unknown[] } }) => (
    <div data-testid="viewer">{`3D xe #${layout.seq} ${layout.code} (${layout.boxes.length} thùng)`}</div>
  ),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const L = UI_LABELS.loadPlan.detail;
const D = UI_LABELS.loadPlan.dialog;
const P = UI_LABELS.loadPlan.preview;
const PATH = `/fulfillment/load-plans/${PLAN_ID}`;
const TWO_VEHICLES = planFixture({
  vehicles: [
    vehicleOfLayout(LAYOUT_PICKUP_KIT),
    vehicleOfLayout({ ...LAYOUT_PICKUP_KIT, seq: 2 }, { needsRecalculation: true }),
  ],
});

/** Bản kế hoạch mà BE trả cho GET chi tiết — đổi giữa chừng để mô phỏng người khác sửa. */
const latest: { plan: PlanDetail; preview: PlanPreview } = {
  plan: planFixture(),
  preview: previewFixture(),
};

const RECONCILIATION: Record<string, unknown> = {
  pieceCheck: {
    key: PLAN_ID,
    code: "LP-20261022-0001",
    packagesIn: 23,
    placed: 23,
    unplaced: 0,
    leftBehind: 0,
    notInPlan: 0,
    balanced: true,
  },
  shipments: [
    {
      key: "s",
      code: "SO-20261004-000001-S1",
      packagesIn: 23,
      placed: 20,
      unplaced: 2,
      leftBehind: 0,
      notInPlan: 0,
      balanced: false,
    },
  ],
  orders: [],
  vsEstimate: {
    estimateIds: ["e-1"],
    notEstimated: ["o-2"],
    vehiclesCompared: false,
    vehiclesByType: [],
    orders: [
      {
        orderId: "o-1",
        estimateId: "e-1",
        vehiclesByType: [{ code: "PICKUP-1T", estimated: 1, actual: 1 }],
      },
    ],
    cartonsByLine: [{ orderLineId: "l-1", sku: "SKU-1", estimated: 10, actual: 12 }],
    volumeMm3: { estimated: 1_000_000_000, actual: 1_200_000_000, deltaPct: 20 },
    weightKg: { estimated: 100, actual: 105, deltaPct: 5 },
    flags: ["ESTIMATE_INCOMPLETE", "VOLUME_ABOVE"],
  },
};

const reconciliation: { current: Record<string, unknown> } = { current: RECONCILIATION };

function renderDetail(
  actor: TestActor,
  plan: PlanDetail = planFixture(),
  search = "",
  extraGet: Record<string, () => unknown> = {},
) {
  latest.plan = plan;
  latest.preview = previewFixture({ baseVersion: plan.version });
  const layouts = plan.vehicles.map((v) => ({ ...LAYOUT_PICKUP_KIT, seq: v.seq }));
  const step = (kind: string) => () => ({
    ...latest.plan,
    version: latest.plan.version + 1,
    note: kind,
  });
  const spies = mockLoadPlanApi(actor, {
    get: {
      [PATH]: () => latest.plan,
      [`${PATH}/layouts`]: () => layouts,
      [`${PATH}/reconciliation`]: () => reconciliation.current,
      ...extraGet,
      "/fulfillment/load-plan-candidates": () => [candidateFixture()],
      "/fulfillment/vehicle-types": () => ({
        items: [
          {
            vehicleTypeId: VEHICLE_TYPE_ID,
            code: "PICKUP",
            name: "Pickup truck",
            kind: "PICKUP",
            innerLengthMm: 1500,
            innerWidthMm: 1140,
            innerHeightMm: 500,
            maxPayloadKg: 800,
            availableCount: 10,
            status: "ACTIVE",
          },
        ],
        page: 0,
        size: 100,
        totalElements: 1,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      }),
    },
    post: {
      [`${PATH}/calculation`]: step("calculate"),
      [`${PATH}/confirmation`]: step("confirm"),
      [`${PATH}/reopening`]: step("reopen"),
      [`${PATH}/cancellation`]: step("cancel"),
      [`${PATH}/unplaced-acknowledgement`]: step("acknowledge"),
      [`${PATH}/vehicles/1/recalculation`]: step("recalculate"),
      [`${PATH}/vehicles/2/recalculation`]: step("recalculate"),
      // XEP-THU: tính chưa lưu → `Preview`; lưu → kế hoạch đã lưu (version +1)
      [`${PATH}/previews`]: () => latest.preview,
      [`${PATH}/vehicles/1/previews`]: () => ({
        ...latest.preview,
        kind: "VEHICLE",
        vehicleSeq: 1,
      }),
      [`${PATH}/vehicles/2/previews`]: () => ({
        ...latest.preview,
        kind: "VEHICLE",
        vehicleSeq: 2,
      }),
      [`${PATH}/previews/${PREVIEW_ID}/acceptance`]: step("accept"),
      // Gỡ lô giao: BE trả kế hoạch còn PLANNED, xe từng chở lô đó chờ tính lại (GET sau đó thấy đúng bản này)
      [`${PATH}/shipments/${SHIPMENT_ID}/removal`]: () => {
        latest.plan = {
          ...latest.plan,
          version: latest.plan.version + 1,
          vehicles: latest.plan.vehicles.map((v) => ({ ...v, needsRecalculation: true })),
        };
        return latest.plan;
      },
    },
    put: { [`${PATH}/inputs`]: step("inputs") },
    delete: { [`${PATH}/previews/${PREVIEW_ID}`]: () => undefined },
  });
  renderLoadPlanScreen(<LoadPlanDetail id={PLAN_ID} />, search);
  return spies;
}

/** Nút split của xe: mở "▾" rồi bấm "Tính lại xe" (không còn là nút chính — nút chính là "Chỉnh xếp tay"). */
async function recalculateFromMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: L.vehicleMoreActions }));
  await user.click(await screen.findByRole("button", { name: L.actions.recalculate }));
}

const calls = (spy: { mock: { calls: unknown[][] } }, url: string) =>
  spy.mock.calls.filter(([u]) => u === url);

describe("LoadPlanDetail — hiển thị", () => {
  it("shows the code, status, mode, shipments, vehicle types and the 3D viewer of the first vehicle", async () => {
    renderDetail(ACTORS.viewOnly);
    expect(await screen.findByText("LP-20261022-0001")).toBeInTheDocument();
    expect(screen.getAllByText("Đã tính xếp").length).toBeGreaterThan(0);
    expect(screen.getByText("Một loại xe")).toBeInTheDocument();
    expect(screen.getByText("SO-20261004-000001-S1")).toBeInTheDocument();
    // Mục 14: loại xe cho phép là thông tin phụ — sau "Thêm thông tin ▾", đóng mặc định
    expect(screen.queryByText("Pickup truck")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: L.moreInfo }));
    // R3: tên của loại xe, không "PICKUP (Xe bán tải)"; mã chỉ ở chú thích
    const type = screen.getByText("Pickup truck");
    expect(type).toHaveAttribute("title", "PICKUP");
    expect(screen.queryByText(/PICKUP \(/)).not.toBeInTheDocument();
    expect(await screen.findByTestId("viewer")).toHaveTextContent("3D xe #1 PICKUP-1T");
    // Warehouse name: see the #286 tests below (BE sends code + name; no directory lookup)
  });

  it("item 12: one vehicle has no per-vehicle item table at all; the metrics strip stays", async () => {
    renderDetail(ACTORS.viewOnly);
    expect(
      (await screen.findAllByText(LOAD_PLANNING_LABELS.metrics.utilization)).length,
    ).toBeGreaterThan(0);
    await screen.findByTestId("viewer");
    expect(screen.queryByText(LOAD_PLANNING_LABELS.itemTable.title)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("table", { name: LOAD_PLANNING_LABELS.itemTable.title }),
    ).not.toBeInTheDocument();
  });

  it("item 12: two vehicles show ONE collapsed row 'Số thùng theo xe'; opening it shows the table grouped by SKU and size (title once)", async () => {
    const user = userEvent.setup();
    renderDetail(ACTORS.viewOnly, TWO_VEHICLES);
    const row = await screen.findByRole("button", { name: LOAD_PLANNING_LABELS.itemTable.title });
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("table", { name: LOAD_PLANNING_LABELS.itemTable.title }),
    ).not.toBeInTheDocument();
    await user.click(row);
    expect(row).toHaveAttribute("aria-expanded", "true");
    const table = screen.getByRole("table", { name: LOAD_PLANNING_LABELS.itemTable.title });
    for (const name of ["Khay giấy", "Ống ly giấy", "Thùng ống hút"])
      expect(within(table).getAllByText(name).length).toBeGreaterThan(0);
    expect(screen.getAllByText(LOAD_PLANNING_LABELS.itemTable.title)).toHaveLength(1);
  });

  it("S16-4 (BE PR #488): the 3D legend and the item table show the product name beside the SKU, looked up in packages[] by partName", async () => {
    const base = planFixture();
    renderDetail(
      ACTORS.viewOnly,
      planFixture({
        vehicles: TWO_VEHICLES.vehicles,
        packages: base.packages.map((p) =>
          p.partName === "Khay giấy" ? { ...p, productName: "Khay giấy 2 lớp in logo" } : p,
        ),
      }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: LOAD_PLANNING_LABELS.itemTable.title }),
    );
    await waitFor(() =>
      expect(screen.getAllByText(/Khay giấy 2 lớp in logo/).length).toBeGreaterThan(1),
    );
    // Chưa có tên (BE cũ hoặc SKU khác): chỉ còn SKU
    expect(screen.getAllByText("Ống ly giấy").length).toBeGreaterThan(0);
    expect(screen.queryByText(/· undefined|· null/)).not.toBeInTheDocument();
  });

  it("without productName (BE before #488) the legend shows only the SKU", async () => {
    renderDetail(ACTORS.viewOnly);
    await screen.findByTestId("viewer");
    expect(screen.queryByText("Khay giấy 2 lớp in logo")).not.toBeInTheDocument();
  });

  it("switches between vehicles; a vehicle that needs recalculation carries a badge and a page notice", async () => {
    const user = userEvent.setup();
    renderDetail(ACTORS.dispatcher, TWO_VEHICLES);
    const group = await screen.findByRole("group", { name: L.vehicleSwitcher });
    const second = within(group).getByRole("button", { name: /Xe #2/ });
    expect(within(second).getByText(L.needsRecalculation)).toBeInTheDocument();
    expect(
      within(within(group).getByRole("button", { name: /Xe #1/ })).queryByText(
        L.needsRecalculation,
      ),
    ).toBeNull();
    expect(screen.getAllByText(L.needsRecalculationAlert).length).toBeGreaterThan(0);
    await user.click(second);
    expect(await screen.findByTestId("viewer")).toHaveTextContent("3D xe #2");
  });

  it("the unplaced tray names each reason in Vietnamese, including SEARCH_CUT_OFF", async () => {
    const reasons = [
      "TOO_LARGE",
      "TOO_HEAVY",
      "NO_VEHICLE_AVAILABLE",
      "NO_SPACE",
      "SEARCH_CUT_OFF",
      "MANUAL",
    ] as const;
    const base = planFixture();
    const plan = planFixture({
      packages: [...base.packages, ...reasons.map((reason, i) => unplacedParcel(reason, i))],
      unplacedCount: reasons.length,
    });
    renderDetail(ACTORS.viewOnly, plan);
    const tray = await screen.findByRole("region", { name: new RegExp(L.unplaced.title) });
    for (const text of [
      "Quá lớn: không loại xe nào đã chọn chứa nổi",
      "Quá nặng so với tải trọng xe",
      "Hết xe của loại phù hợp",
      "Không còn chỗ trên xe",
      "Dừng do hết thời gian tính",
      "Được bỏ ra khỏi xe thủ công",
    ])
      expect(within(tray).getByText(text)).toBeInTheDocument();
    expect(within(tray).getByText(L.unplaced.pending)).toBeInTheDocument();
  });

  it("item 13: with nothing unplaced the 'Thùng chưa xếp' section is hidden (the metrics strip already says 'Chưa xếp 0')", async () => {
    renderDetail(ACTORS.viewOnly);
    await screen.findByTestId("viewer");
    expect(screen.queryByText(L.unplaced.title)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: new RegExp(L.unplaced.title) }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText(LOAD_PLANNING_LABELS.metrics.unplaced).length).toBeGreaterThan(0);
  });

  it("item 11: the fill % is no longer repeated per vehicle; 'Tải trọng x%' sits by the vehicle button", async () => {
    renderDetail(ACTORS.viewOnly);
    const group = await screen.findByRole("group", { name: L.vehicleSwitcher });
    await screen.findByTestId("viewer");
    // "Lấp đầy thể tích" chỉ còn ở thanh số liệu (trước đây thêm một lần ở dòng số liệu của xe)
    expect(screen.getAllByText(LOAD_PLANNING_LABELS.metrics.utilization)).toHaveLength(1);
    // Lấp đầy ở nút xe; tải trọng đứng cạnh nút, không còn trong một dòng "Số kiện · Lấp đầy · Tải trọng"
    expect(within(group).getByRole("button", { name: /Xe #1/ })).toHaveTextContent(/\d+(,\d)?%/);
    expect(screen.getAllByText(L.vehicleWeightFill)).toHaveLength(1);
    expect(screen.getByText(L.vehicleWeightFill).textContent).toMatch(/\d+(,\d)?%$/);
  });

  it("item 14: the profile frame shows Kho, Chế độ, Lô giao and Tính lúc; the rest sits behind 'Thêm thông tin' (closed by default)", async () => {
    const user = userEvent.setup();
    renderDetail(
      ACTORS.viewOnly,
      planFixture({ calculatedAt: "2026-10-22T03:00:00Z", note: "Giao gấp" }),
    );
    await screen.findByText("LP-20261022-0001");
    for (const label of [L.warehouse, L.mode, L.shipments, L.calculatedAt])
      expect(screen.getByText(label)).toBeInTheDocument();
    for (const label of [L.vehicleTypes, L.createdAt, L.note])
      expect(screen.queryByText(label)).not.toBeInTheDocument();
    const more = screen.getByRole("button", { name: L.moreInfo });
    expect(more).toHaveAttribute("aria-expanded", "false");
    await user.click(more);
    for (const label of [L.vehicleTypes, L.createdAt, L.note])
      expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByText("Giao gấp")).toBeInTheDocument();
  });

  it("owner 04/12: a cancelled plan always shows 'Huỷ lúc' and 'Lý do' (not behind 'Thêm thông tin'); a reopened plan its reason", async () => {
    renderDetail(
      ACTORS.viewOnly,
      planFixture({
        status: "CANCELLED",
        cancelledAt: "2026-10-23T03:00:00Z",
        cancelReason: "Khách đổi lịch",
      }),
    );
    await screen.findByText("LP-20261022-0001");
    expect(screen.getByText(L.cancelledAt)).toBeInTheDocument();
    expect(screen.getByText(L.reason)).toBeInTheDocument();
    expect(screen.getByText("Khách đổi lịch")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.moreInfo })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    cleanup();
    vi.restoreAllMocks();
    renderDetail(ACTORS.viewOnly, planFixture({ reopenReason: "Đổi xe" }));
    await screen.findByText("LP-20261022-0001");
    expect(screen.getByText(L.reason)).toBeInTheDocument();
    expect(screen.getByText("Đổi xe")).toBeInTheDocument();
  });

  it("item 14: a confirmed plan shows 'Chốt lúc' instead of 'Tính lúc'", async () => {
    renderDetail(
      ACTORS.viewOnly,
      planFixture({
        status: "CONFIRMED",
        calculatedAt: "2026-10-22T03:00:00Z",
        confirmedAt: "2026-10-22T04:00:00Z",
      }),
    );
    await screen.findByText("LP-20261022-0001");
    expect(screen.getByText(L.confirmedAt)).toBeInTheDocument();
    expect(screen.queryByText(L.calculatedAt)).not.toBeInTheDocument();
  });

  it("the reconciliation tab shows the piece check and the vsEstimate flags as advisory, not blocking", async () => {
    renderDetail(ACTORS.viewOnly, planFixture(), "?tab=reconciliation");
    const R = L.reconciliation;
    // Mục 20: không tiêu đề "Đối chiếu số kiện" (trùng tên tab) và không câu giải thích; cột đầu là "Phạm vi"
    expect(await screen.findByText(R.balanced)).toBeInTheDocument();
    expect(screen.queryByText(R.pieceCheck, { selector: "h3" })).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Số thùng kế hoạch giữ = đã xếp \+ chưa xếp/),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: R.scope })).toBeInTheDocument();
    expect(screen.getByText(R.unbalanced)).toBeInTheDocument();
    // Mục 21: bỏ câu "Chỉ để tham khảo…"
    expect(screen.queryByText(/Chỉ để tham khảo/)).not.toBeInTheDocument();
    expect(screen.getByText("Ước lượng bỏ sót dòng hàng vì thiếu kích thước")).toBeInTheDocument();
    expect(screen.getByText("Thể tích vượt ước lượng trên 10%")).toBeInTheDocument();
    expect(screen.getByText(R.notEstimated(1))).toBeInTheDocument();
    expect(screen.getByText(R.vehiclesNotCompared)).toBeInTheDocument();
    expect(screen.getByText("+20,00%")).toBeInTheDocument();
  });
});

describe("LoadPlanDetail — dữ liệu BE bỏ trường null", () => {
  it("reconciliation with NO order estimated (volume / weight omitted, only NO_ESTIMATE) renders, no generic error", async () => {
    reconciliation.current = {
      pieceCheck: RECONCILIATION.pieceCheck,
      shipments: [],
      orders: [],
      vsEstimate: {
        estimateIds: [],
        notEstimated: ["o-1"],
        vehiclesCompared: false,
        vehiclesByType: [],
        orders: [],
        cartonsByLine: [],
        flags: ["NO_ESTIMATE"],
      },
    };
    renderDetail(ACTORS.viewOnly, planFixture(), "?tab=reconciliation");
    // Mục 21: MỘT dòng xám, không hộp cam "Có đơn chưa có ước lượng…" và không dòng lặp
    expect(await screen.findByText("1 đơn chưa có ước lượng, chưa so được.")).toBeInTheDocument();
    expect(screen.getByText(L.reconciliation.notEstimated(1))).toBeInTheDocument();
    expect(
      screen.queryByText("Có đơn chưa có ước lượng nên không so được"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(L.reconciliation.noFlags)).not.toBeInTheDocument();
    expect(screen.queryByText(/không nằm trong phép so/)).not.toBeInTheDocument();
    expect(screen.queryByText(ERRORS.generic)).not.toBeInTheDocument();
    // Nothing was estimated: no measures table and no "several orders" note
    expect(screen.queryByText(L.reconciliation.volume)).not.toBeInTheDocument();
    expect(screen.queryByText(L.reconciliation.vehiclesNotCompared)).not.toBeInTheDocument();
  });

  it("names the warehouse from the code + name BE returns, without loading the warehouse directory (#286)", async () => {
    const { get } = renderDetail(
      ACTORS.viewOnly,
      planFixture({ warehouseCode: "HN", warehouseName: "Kho Hà Nội" }),
    );
    expect(await screen.findByText("LP-20261022-0001")).toBeInTheDocument();
    const field = screen.getByText(L.warehouse).closest("div") as HTMLElement;
    expect(within(field).getByText("HN · Kho Hà Nội")).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === "/warehouses")).toBe(false);
  });

  it("an older BE without the warehouse name shows a dash, never a raw warehouse id", async () => {
    renderDetail(
      ACTORS.viewOnly,
      planFixture({ warehouseId: "8f0c5d52-1111-4222-8333-944455556666" }),
    );
    expect(await screen.findByText("LP-20261022-0001")).toBeInTheDocument();
    const field = screen.getByText(L.warehouse).closest("div") as HTMLElement;
    expect(within(field).getByText(L.unknownWarehouse)).toBeInTheDocument();
    expect(screen.queryByText(/8f0c5d52/)).not.toBeInTheDocument();
  });
});

describe("LoadPlanDetail — hộp thoại xác nhận ngay trong trang", () => {
  it("confirming sends expectedVersion and closes the dialog", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(ACTORS.dispatcher);
    await user.click(await screen.findByRole("button", { name: L.actions.confirm }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: D.confirm.confirm }));
    await waitFor(() => expect(calls(post, `${PATH}/confirmation`)).toHaveLength(1));
    expect(calls(post, `${PATH}/confirmation`)[0][1]).toEqual({ expectedVersion: 4 });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("item 16: the confirm dialog says how many trips it creates; the unplaced line only shows when parcels are unplaced", async () => {
    const user = userEvent.setup();
    renderDetail(ACTORS.dispatcher);
    await user.click(await screen.findByRole("button", { name: L.actions.confirm }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Tạo 1 chuyến xe chờ phân xe & tài xế.")).toBeInTheDocument();
    expect(within(dialog).queryByText(/chưa xếp sẽ về khu chờ xuất/)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Khoá thùng và bố cục/)).not.toBeInTheDocument();
    cleanup();
    vi.restoreAllMocks();
    // Còn kiện chưa xếp (đã xác nhận để lại) → dòng thứ hai
    renderDetail(
      ACTORS.dispatcher,
      planWithUnplaced("NO_SPACE", {
        unplacedAcknowledgement: { at: "2026-10-22T05:00:00Z", by: null, note: null },
      }),
    );
    await user.click(await screen.findByRole("button", { name: L.actions.confirm }));
    const second = await screen.findByRole("dialog");
    expect(within(second).getByText("Tạo 1 chuyến xe chờ phân xe & tài xế.")).toBeInTheDocument();
    expect(within(second).getByText("1 thùng chưa xếp sẽ về khu chờ xuất.")).toBeInTheDocument();
  });

  it("09 §4.2 step 9: a PLANNED plan takes one shipment out after a confirmation; the vehicle that carried it shows 'Cần tính lại'", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(ACTORS.dispatcher);
    await user.click((await planAction(user, L.actions.removeShipment)) as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(D.removeShipment.description)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: D.removeShipment.confirm }));
    expect(await within(dialog).findByText(D.removeShipment.required)).toBeInTheDocument();
    expect(calls(post, `${PATH}/shipments/${SHIPMENT_ID}/removal`)).toHaveLength(0);

    await user.click(within(dialog).getByRole("radio", { name: /SO-20261004-000001-S1/ }));
    await user.click(within(dialog).getByRole("button", { name: D.removeShipment.confirm }));
    await waitFor(() =>
      expect(calls(post, `${PATH}/shipments/${SHIPMENT_ID}/removal`)).toHaveLength(1),
    );
    expect(calls(post, `${PATH}/shipments/${SHIPMENT_ID}/removal`)[0][1]).toEqual({
      expectedVersion: 4,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect((await screen.findAllByText(L.needsRecalculation)).length).toBeGreaterThan(0);
    expect(screen.getByText(L.needsRecalculationAlert)).toBeInTheDocument();
  });

  it.each(["DRAFT", "CONFIRMED"] as const)(
    "%s: no 'Gỡ lô giao' (a draft changes its inputs; a confirmed plan is reopened first, BR-14)",
    async (status) => {
      renderDetail(ACTORS.dispatcher, planFixture({ status }));
      await screen.findByText("LP-20261022-0001");
      expect(await planAction(userEvent.setup(), L.actions.removeShipment)).toBeNull();
    },
  );

  it("cancel needs a reason: the confirm button stays off until one is typed, then it is sent trimmed", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(ACTORS.dispatcher);
    await user.click((await planAction(user, L.actions.cancel)) as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: D.cancel.confirm });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), "  Khách đổi lịch  ");
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    await waitFor(() => expect(calls(post, `${PATH}/cancellation`)).toHaveLength(1));
    expect(calls(post, `${PATH}/cancellation`)[0][1]).toEqual({
      expectedVersion: 4,
      reason: "Khách đổi lịch",
    });
  });

  it("reopening a CONFIRMED plan needs a reason too", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(ACTORS.dispatcher, planFixture({ status: "CONFIRMED" }));
    await user.click((await planAction(user, L.actions.reopen)) as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: D.reopen.confirm })).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), "Đổi xe");
    await user.click(within(dialog).getByRole("button", { name: D.reopen.confirm }));
    await waitFor(() =>
      expect(calls(post, `${PATH}/reopening`)[0]?.[1]).toEqual({
        expectedVersion: 4,
        reason: "Đổi xe",
      }),
    );
  });

  it("acknowledging the unplaced parcels posts the version; LP-4 refusal names the order in the dialog", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(ACTORS.dispatcher, planWithUnplaced());
    post.mockRejectedValueOnce(
      new ApiError(409, "ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED", "x", {
        orderNumber: "SO-20261004-000001",
      }),
    );
    await user.click((await screen.findAllByRole("button", { name: L.actions.acknowledge }))[0]);
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: D.acknowledge.confirm }));
    expect(await within(dialog).findByText(/SO-20261004-000001/)).toBeInTheDocument();
    // Dialog stays open so the dispatcher can read the reason; a second try is allowed
    await user.click(within(dialog).getByRole("button", { name: D.acknowledge.confirm }));
    await waitFor(() => expect(calls(post, `${PATH}/unplaced-acknowledgement`)).toHaveLength(2));
    expect(calls(post, `${PATH}/unplaced-acknowledgement`)[1][1]).toEqual({ expectedVersion: 4 });
  });

  it("every mutation carries expectedVersion: a 409 OPTIMISTIC_LOCK reloads the plan, says so, and the retry sends the NEW version", async () => {
    const user = userEvent.setup();
    const { get, post } = renderDetail(ACTORS.dispatcher);
    await user.click(await screen.findByRole("button", { name: L.actions.confirm }));
    const dialog = await screen.findByRole("dialog");
    const before = calls(get, PATH).length;
    // Người khác sửa kế hoạch → BE trả version 5
    latest.plan = { ...latest.plan, version: 5 };
    post.mockRejectedValueOnce(new ApiError(409, "OPTIMISTIC_LOCK", "changed"));
    await user.click(within(dialog).getByRole("button", { name: D.confirm.confirm }));
    expect(await within(dialog).findByText(ERRORS.OPTIMISTIC_LOCK)).toBeInTheDocument();
    await waitFor(() => expect(calls(get, PATH).length).toBeGreaterThan(before));
    await user.click(within(dialog).getByRole("button", { name: D.confirm.confirm }));
    await waitFor(() => expect(calls(post, `${PATH}/confirmation`)).toHaveLength(2));
    expect(calls(post, `${PATH}/confirmation`).map(([, body]) => body)).toEqual([
      { expectedVersion: 4 },
      { expectedVersion: 5 },
    ]);
  });

  it("a plan with a vehicle type that went INACTIVE: it is left out of the inputs sent, with a notice", async () => {
    const user = userEvent.setup();
    const base = planFixture();
    const retired = {
      ...base.vehicleTypes[0],
      vehicleTypeId: "retired-type",
      code: "OLD-TRUCK",
      status: "INACTIVE" as const,
    };
    const { put } = renderDetail(
      ACTORS.dispatcher,
      planFixture({ status: "DRAFT", vehicles: [], vehicleTypes: [base.vehicleTypes[0], retired] }),
    );
    await user.click((await planAction(user, L.actions.editInputs)) as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(D.editInputs.inactiveDropped("OLD-TRUCK"))).toBeInTheDocument();
    await within(dialog).findByText(candidateFixture().code);
    await user.click(within(dialog).getByRole("button", { name: D.editInputs.confirm }));
    await waitFor(() => expect(calls(put, `${PATH}/inputs`)).toHaveLength(1));
    expect(calls(put, `${PATH}/inputs`)[0][1]).toMatchObject({ vehicleTypeIds: [VEHICLE_TYPE_ID] });
  });

  it("changing the inputs (PUT) sends the whole selection with the version; the plan's own parcels count as free", async () => {
    const user = userEvent.setup();
    const { get, put } = renderDetail(
      ACTORS.dispatcher,
      planFixture({ status: "DRAFT", vehicles: [], packages: [], packageCount: 0, placedCount: 0 }),
    );
    await user.click((await planAction(user, L.actions.editInputs)) as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText(candidateFixture().code);
    await user.click(within(dialog).getByRole("radio", { name: /Ít xe nhất/ }));
    await user.click(within(dialog).getByRole("button", { name: D.editInputs.confirm }));
    await waitFor(() => expect(calls(put, `${PATH}/inputs`)).toHaveLength(1));
    expect(calls(put, `${PATH}/inputs`)[0][1]).toEqual({
      expectedVersion: 4,
      shipmentIds: [SHIPMENT_ID],
      vehicleTypeIds: [VEHICLE_TYPE_ID],
      selectionMode: "FEWEST_VEHICLES",
    });
    const params = get.mock.calls.find(([url]) => url === "/fulfillment/load-plan-candidates")?.[1]
      ?.params;
    expect(params).toMatchObject({ loadPlanId: PLAN_ID });
  });

  it("'Lưu và tính lại xe' saves then recalculates at once with the saved version, and the dialog closes", async () => {
    const user = userEvent.setup();
    const { put, post } = renderDetail(
      ACTORS.dispatcher,
      planFixture({ status: "DRAFT", vehicles: [], packages: [], packageCount: 0, placedCount: 0 }),
    );
    await user.click((await planAction(user, L.actions.editInputs)) as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText(candidateFixture().code);
    await user.click(within(dialog).getByRole("button", { name: "Lưu và tính lại xe" }));
    await waitFor(() => expect(calls(post, `${PATH}/calculation`)).toHaveLength(1));
    // The PUT answered version 5 (mock: +1); the calculation carries that, not the 4 read earlier
    expect(calls(put, `${PATH}/inputs`)[0][1]).toMatchObject({ expectedVersion: 4 });
    expect(calls(post, `${PATH}/calculation`)[0][1]).toEqual({ expectedVersion: 5 });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("a failed recalculation after the save closes the dialog and the page says so, keeping the saved inputs", async () => {
    const user = userEvent.setup();
    const { put, post } = renderDetail(
      ACTORS.dispatcher,
      planFixture({ status: "DRAFT", vehicles: [], packages: [], packageCount: 0, placedCount: 0 }),
    );
    const failure = new ApiError(409, "LOAD_PLAN_EMPTY", "empty");
    post.mockRejectedValueOnce(failure);
    await user.click((await planAction(user, L.actions.editInputs)) as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText(candidateFixture().code);
    await user.click(within(dialog).getByRole("button", { name: "Lưu và tính lại xe" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(
      await screen.findByText(D.editInputs.calcFailed(loadPlanErrorMessage(failure)), {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(calls(put, `${PATH}/inputs`)).toHaveLength(1);
  });

  it("XEP-THU: on a plan with vehicles the dialog only calculates a result (no PUT); a refusal stays in the dialog with the choice kept, a retry opens the unsaved result", async () => {
    const user = userEvent.setup();
    const { post, put } = renderDetail(ACTORS.dispatcher, TWO_VEHICLES);
    const failure = new ApiError(409, "LOAD_PLAN_EMPTY", "empty");
    post.mockRejectedValueOnce(failure);
    await user.click(await screen.findByRole("button", { name: L.vehicleMoreActions }));
    await user.click(await screen.findByRole("button", { name: L.actions.changeVehicle }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText(candidateFixture().code);
    await user.click(within(dialog).getByRole("radio", { name: /Ít xe nhất/ }));
    await user.click(within(dialog).getByRole("button", { name: D.editInputs.calculate }));
    expect(await within(dialog).findByText(loadPlanErrorMessage(failure))).toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: /Ít xe nhất/ })).toBeChecked();
    await user.click(within(dialog).getByRole("button", { name: D.editInputs.calculate }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls(put, `${PATH}/inputs`)).toHaveLength(0);
    expect(calls(post, `${PATH}/previews`)).toHaveLength(2);
    expect(calls(post, `${PATH}/previews`)[1][1]).toEqual({
      expectedVersion: 4,
      inputs: {
        shipmentIds: [SHIPMENT_ID],
        vehicleTypeIds: [VEHICLE_TYPE_ID],
        selectionMode: "FEWEST_VEHICLES",
      },
    });
    expect(await screen.findByRole("region", { name: P.title })).toBeInTheDocument();
  });
});

describe("LoadPlanDetail — tính lại xe và đưa thùng lại vào xe", () => {
  it("the vehicle's split button: main = 'Chỉnh xếp tay'; 'Tính lại xe' and 'Đổi loại xe' sit in its ▾ list, 'Đổi loại xe' opens the edit-inputs dialog", async () => {
    const user = userEvent.setup();
    renderDetail(ACTORS.dispatcher, TWO_VEHICLES);
    const main = await screen.findByRole("button", { name: UI_LABELS.loadPlan.editor.open });
    expect(main).toBeVisible();
    expect(screen.queryByRole("button", { name: L.actions.recalculate })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.actions.changeVehicle })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.vehicleMoreActions }));
    expect(L.actions.editInputs).toBe("Đổi loại xe / chế độ");
    expect(D.editInputs.title).toBe("Sửa kế hoạch");
    await user.click(screen.getByRole("button", { name: L.actions.changeVehicle }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: `${D.editInputs.title} ${TWO_VEHICLES.code}` }),
    ).toBeInTheDocument();
  });

  it("hides 'Đổi loại xe' when the viewer cannot edit inputs", async () => {
    renderDetail(ACTORS.viewOnly, TWO_VEHICLES);
    await screen.findByRole("link", { name: LOAD_PLAN_PRINT_LABELS.printButton });
    expect(screen.queryByRole("button", { name: L.actions.changeVehicle })).not.toBeInTheDocument();
  });

  it("XEP-THU: 'Tính lại xe' previews the viewed vehicle with its seq and the plan version, and saves nothing", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(ACTORS.dispatcher, TWO_VEHICLES);
    await recalculateFromMenu(user);
    await waitFor(() => expect(calls(post, `${PATH}/vehicles/1/previews`)).toHaveLength(1));
    expect(calls(post, `${PATH}/vehicles/1/previews`)[0][1]).toEqual({ expectedVersion: 4 });
    expect(calls(post, `${PATH}/vehicles/1/recalculation`)).toHaveLength(0);
    expect(await screen.findByRole("region", { name: P.title })).toBeInTheDocument();
  });

  it("XEP-THU: 'đưa lại vào xe' previews the viewed vehicle with addPackageIds taken from the tray", async () => {
    const user = userEvent.setup();
    const plan = planWithUnplaced("NO_SPACE");
    const { post } = renderDetail(ACTORS.dispatcher, plan);
    const checkbox = await screen.findByRole("checkbox", { name: /PKG-U1/ });
    const button = screen.getByRole("button", { name: L.unplaced.returnToVehicle(1) });
    expect(button).toBeDisabled();
    await user.click(checkbox);
    await user.click(button);
    await waitFor(() => expect(calls(post, `${PATH}/vehicles/1/previews`)).toHaveLength(1));
    expect(calls(post, `${PATH}/vehicles/1/previews`)[0][1]).toEqual({
      expectedVersion: 4,
      addPackageIds: ["unplaced-NO_SPACE-1"],
    });
    expect(calls(post, `${PATH}/vehicles/1/recalculation`)).toHaveLength(0);
  });

  it("a ticked parcel that left the tray meanwhile is dropped: it is not sent in addPackageIds", async () => {
    const user = userEvent.setup();
    const base = planFixture();
    const [a, b] = [unplacedParcel("NO_SPACE", 1), unplacedParcel("NO_SPACE", 2)];
    const withTray = (tray: typeof base.packages, version: number) =>
      planFixture({
        packages: [...base.packages, ...tray],
        packageCount: base.packageCount + 2,
        unplacedCount: tray.filter((p) => p.vehicleSeq == null).length,
        version,
      });
    const { post } = renderDetail(ACTORS.dispatcher, withTray([a, b], 4));
    // The two identical parcels are one row: each is ticked from the list of its codes
    await user.click(await screen.findByRole("button", { name: L.unplaced.viewCodes(2) }));
    const codes = await screen.findByRole("dialog");
    await user.click(within(codes).getByRole("checkbox", { name: /PKG-U1/ }));
    await user.click(within(codes).getByRole("checkbox", { name: /PKG-U2/ }));
    await user.click(within(codes).getByRole("button", { name: L.unplaced.close }));
    // Someone else put A on vehicle 1 (version 5): our try is refused as stale, the plan reloads and only B is on the tray
    latest.plan = withTray([{ ...a, vehicleSeq: 1, unplacedReason: null }, b], 5);
    post.mockRejectedValueOnce(new ApiError(409, "OPTIMISTIC_LOCK", "changed"));
    await recalculateFromMenu(user);
    // A alone left: the row is B alone (no group any more) and still ticked
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: L.unplaced.viewCodes(2) })).toBeNull(),
    );
    expect(await screen.findByRole("checkbox", { name: /PKG-U2/ })).toBeChecked();
    await user.click(screen.getByRole("button", { name: L.unplaced.returnToVehicle(1) }));
    await waitFor(() => expect(calls(post, `${PATH}/vehicles/1/previews`)).toHaveLength(2));
    expect(calls(post, `${PATH}/vehicles/1/previews`)[1][1]).toEqual({
      expectedVersion: 5,
      addPackageIds: [b.packageId],
    });
  });

  it("LOAD_PLAN_PACKAGE_NOT_ON_TRAY (VALIDATION_FAILED) says the parcel left the tray and reloads the plan", async () => {
    const user = userEvent.setup();
    const { get, post } = renderDetail(ACTORS.dispatcher, planWithUnplaced("NO_SPACE"));
    post.mockRejectedValueOnce(
      new ApiError(
        400,
        "VALIDATION_FAILED",
        "x",
        { p: "not on the plan's tray" },
        undefined,
        { p: "LOAD_PLAN_PACKAGE_NOT_ON_TRAY" },
        [{ field: "p", message: "not on the plan's tray", code: "LOAD_PLAN_PACKAGE_NOT_ON_TRAY" }],
      ),
    );
    await user.click(await screen.findByRole("checkbox", { name: /PKG-U1/ }));
    const before = calls(get, PATH).length;
    await user.click(screen.getByRole("button", { name: L.unplaced.returnToVehicle(1) }));
    expect(await screen.findByText(ERRORS.LOAD_PLAN_PACKAGE_NOT_ON_TRAY)).toBeInTheDocument();
    await waitFor(() => expect(calls(get, PATH).length).toBeGreaterThan(before));
  });

  it("a recalculation refused by the BE shows its Vietnamese reason on the page", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(ACTORS.dispatcher);
    post.mockRejectedValueOnce(new ApiError(409, "INVALID_LOAD_PLAN_TRANSITION", "x"));
    await recalculateFromMenu(user);
    expect(await screen.findByText(ERRORS.INVALID_LOAD_PLAN_TRANSITION)).toBeInTheDocument();
  });
});

describe("LoadPlanDetail — cổng quyền và trạng thái", () => {
  it("view-only: no action button anywhere, and a sentence says why", async () => {
    renderDetail(ACTORS.viewOnly, planWithUnplaced());
    await screen.findByText("LP-20261022-0001");
    for (const name of Object.values(L.actions))
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByText(L.viewOnly)).toBeInTheDocument();
  });

  it.each(["CANCELLED", "DISPATCHED"] as const)(
    "%s is final: no mutating button even for a dispatcher",
    async (status) => {
      renderDetail(ACTORS.dispatcher, planFixture({ status }));
      await screen.findByText("LP-20261022-0001");
      for (const name of Object.values(L.actions))
        expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
      expect(screen.getByText(L.finalState)).toBeInTheDocument();
    },
  );

  it("DRAFT offers calculate / edit inputs / cancel, not confirm or reopen", async () => {
    renderDetail(
      ACTORS.dispatcher,
      planFixture({
        status: "DRAFT",
        vehicles: [],
        packages: [],
        packageCount: 0,
        placedCount: 0,
        calculatedAt: null,
      }),
    );
    // S16-4: một nút chính (tính xếp xe); đổi đầu vào / huỷ nằm trong menu "Thao tác khác". Mục 9: ô trống của bản nháp
    // chưa tính cũng có nút "Tính xếp xe" — nên có hai nút cùng tên
    expect(
      (await screen.findAllByRole("button", { name: L.actions.calculate })).length,
    ).toBeGreaterThan(0);
    const user = userEvent.setup();
    expect(await planAction(user, L.actions.editInputs)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.actions.cancel })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.actions.confirm })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.actions.reopen })).not.toBeInTheDocument();
    expect(screen.getByText(L.notCalculatedTitle(1, 0))).toBeInTheDocument();
  });

  it("items 9/10: a draft never calculated shows ONE empty state — no unplaced section, no tabs, no orange warning", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(
      ACTORS.dispatcher,
      // 6 kiện còn trên "khay" nhưng chưa tính: không được báo là chưa xếp
      planWithUnplaced("NO_SPACE", { status: "DRAFT", vehicles: [], calculatedAt: null }),
    );
    const empty = await screen.findByText(/^Chưa tính xếp xe · \d+ lô · \d+ thùng$/);
    expect(empty).toBeInTheDocument();
    expect(screen.queryByText(L.unplaced.title)).not.toBeInTheDocument();
    expect(screen.queryByText(L.unplaced.pending)).not.toBeInTheDocument();
    expect(screen.queryByText(L.unplaced.notCalculated)).not.toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.queryByText(L.tabs.reconciliation)).not.toBeInTheDocument();
    // Nút trong ô trống tính xếp xe ngay
    await user.click(
      within(empty.parentElement as HTMLElement).getByRole("button", {
        name: L.actions.calculate,
      }),
    );
    await waitFor(() => expect(calls(post, `${PATH}/calculation`)).toHaveLength(1));
  });

  it("items 9/10: a draft that WAS calculated but placed nothing (0 vehicles) still shows the unplaced section (with its pending note) and the tabs", async () => {
    renderDetail(
      ACTORS.dispatcher,
      planWithUnplaced("TOO_LARGE", {
        status: "DRAFT",
        vehicles: [],
        calculatedAt: "2026-10-22T02:05:00Z",
      }),
    );
    expect(await screen.findByText(`${L.unplaced.title} (1)`)).toBeInTheDocument();
    expect(screen.getByText(L.unplaced.pending)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: L.tabs.reconciliation })).toBeInTheDocument();
    expect(screen.queryByText(/^Chưa tính xếp xe · \d+ lô/)).not.toBeInTheDocument();
  });

  it("item 10: once calculated, the 'Xếp xe' and 'Đối chiếu' tabs are there", async () => {
    renderDetail(ACTORS.viewOnly);
    expect(
      await screen.findByRole("tab", { name: new RegExp(L.tabs.loading) }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: L.tabs.reconciliation })).toBeInTheDocument();
  });

  it("S16-5: a draft with no layout calculates at once, no 'will replace the layout' dialog, and says it is calculating", async () => {
    const user = userEvent.setup();
    let release: (plan: PlanDetail) => void = () => undefined;
    const draft = planFixture({
      status: "DRAFT",
      vehicles: [],
      packages: [],
      packageCount: 0,
      placedCount: 0,
      version: 3,
      calculatedAt: null,
    });
    const { post } = renderDetail(ACTORS.dispatcher, draft);
    post.mockImplementationOnce(
      () => new Promise((resolve) => (release = (plan) => resolve({ data: plan }))),
    );
    await user.click(
      (await screen.findAllByRole("button", { name: L.actions.calculate }))[0] as HTMLElement,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByText(L.calculating)).toBeInTheDocument();
    for (const button of screen.getAllByRole("button", { name: L.actions.calculating }))
      expect(button).toBeDisabled();
    expect(post.mock.calls.find(([url]) => url === `${PATH}/calculation`)?.[1]).toEqual({
      expectedVersion: 3,
    });
    release(planFixture({ status: "PLANNED", version: 4 }));
    await waitFor(() => expect(screen.queryByText(L.calculating)).not.toBeInTheDocument());
  });

  it("confirm is shown but disabled while the unplaced parcels are not acknowledged (BR-13)", async () => {
    renderDetail(ACTORS.dispatcher, planWithUnplaced());
    expect(await screen.findByRole("button", { name: L.actions.confirm })).toBeDisabled();
  });

  it("R7: the reason confirm is locked is written under the button, with the way out (not only on hover)", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(ACTORS.dispatcher, planWithUnplaced());
    expect(await screen.findByText(L.confirmBlocked.unplacedPending)).toBeInTheDocument();
    // "Để lại các kiện chưa xếp" nằm ngay cạnh lý do: mở thẳng hộp thoại xác nhận
    await user.click(
      screen.getAllByRole("button", { name: L.actions.acknowledge })[0] as HTMLElement,
    );
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("S16-4: one primary button; the other actions sit in the 'Thao tác khác' menu", async () => {
    renderDetail(ACTORS.dispatcher);
    expect(await screen.findByRole("button", { name: L.actions.confirm })).toBeInTheDocument();
    for (const name of [L.actions.editInputs, L.actions.cancel, L.actions.calculate])
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: L.actions.more }));
    for (const name of [L.actions.editInputs, L.actions.cancel, L.actions.calculate])
      expect(await screen.findByRole("button", { name })).toBeInTheDocument();
  });

  it("S16-6: a confirmed plan says what comes next and opens each trip with one click", async () => {
    const loadOf = (n: number) => ({
      loadId: `load-${n}`,
      code: `LD-20261022-000${n}`,
      status: "PLANNED",
    });
    const base = planFixture({ status: "CONFIRMED" });
    renderDetail(
      ACTORS.dispatcher,
      planFixture({
        status: "CONFIRMED",
        vehicles: base.vehicles.map((v, i) => ({ ...v, load: loadOf(i + 1) })),
      }),
    );
    // Mục 15: MỘT dòng "Chuyến xe: LD-… · trạng thái" + [Mở chuyến xe] (+ "Về đơn") — không hộp tiêu đề / câu hướng dẫn
    expect(await screen.findByText(new RegExp(`${L.confirmed.loads}:`))).toBeInTheDocument();
    expect(screen.queryByText(/Mỗi xe đã thành một chuyến xe/)).not.toBeInTheDocument();
    const link = screen.getByRole("link", { name: L.confirmed.open });
    expect(link).toHaveAttribute("href", "/admin/loads/load-1");
    // Mã chuyến là liên kết trên dòng này, và còn ở cạnh nút chọn xe (mục 11)
    for (const code of screen.getAllByRole("link", { name: "LD-20261022-0001" }))
      expect(code).toHaveAttribute("href", "/admin/loads/load-1");
    expect(screen.getByText(/Đã lập kế hoạch/)).toBeInTheDocument();
  });

  it("item 15: several vehicles list every load code (each a link) on the same line, no single 'Mở chuyến xe' button", async () => {
    const loadOf = (n: number) => ({
      loadId: `load-${n}`,
      code: `LD-20261022-000${n}`,
      status: "PLANNED",
    });
    renderDetail(
      ACTORS.dispatcher,
      planFixture({
        status: "CONFIRMED",
        vehicles: TWO_VEHICLES.vehicles.map((v, i) => ({ ...v, load: loadOf(i + 1) })),
      }),
    );
    const line = (await screen.findByText(new RegExp(`${L.confirmed.loads}:`))).closest(
      "span",
    ) as HTMLElement;
    expect(within(line).getByRole("link", { name: "LD-20261022-0001" })).toHaveAttribute(
      "href",
      "/admin/loads/load-1",
    );
    expect(within(line).getByRole("link", { name: "LD-20261022-0002" })).toHaveAttribute(
      "href",
      "/admin/loads/load-2",
    );
    expect(screen.queryByRole("link", { name: L.confirmed.open })).not.toBeInTheDocument();
  });

  it("an unknown plan is 'not found'; a failing server offers a retry; no READ is a permission message", async () => {
    mockLoadPlanApi(ACTORS.viewOnly, {
      get: {
        [PATH]: () => {
          throw new ApiError(404, "LOAD_PLAN_NOT_FOUND", "x");
        },
      },
    });
    renderLoadPlanScreen(<LoadPlanDetail id={PLAN_ID} />);
    expect(await screen.findByText(UI_LABELS.loadPlan.notFoundTitle)).toBeInTheDocument();
    cleanup();
    vi.restoreAllMocks();
    renderDetail(ACTORS.noRead);
    expect(await screen.findByText(UI_LABELS.loadPlan.noReadTitle)).toBeInTheDocument();
    cleanup();
    vi.restoreAllMocks();
    renderDetail(ACTORS.noAccess);
    expect(await screen.findByText(PERMISSION_UI.deniedTitle)).toBeInTheDocument();
  });
});

beforeEach(() => {
  latest.plan = planFixture();
  reconciliation.current = RECONCILIATION;
});

describe("LoadPlanDetail — tính xếp xe chưa lưu (XEP-THU)", () => {
  /** Mở kết quả chưa lưu bằng nút chính "Tính xếp xe" của đầu trang. */
  async function openPreview(plan: PlanDetail = planFixture()) {
    const user = userEvent.setup();
    const spies = renderDetail(ACTORS.dispatcher, plan);
    await user.click(
      (await planAction(user, L.actions.calculate).then(
        (button) => button ?? screen.findByRole("button", { name: L.actions.calculate }),
      )) as HTMLElement,
    );
    const banner = await screen.findByRole("region", { name: P.title });
    return { user, banner, ...spies };
  }

  it("'Tính xếp xe' on a plan with a layout asks nothing and calculates a result that is not saved: no /calculation, banner + compare, old layout kept in the store", async () => {
    const { banner, post, put } = await openPreview();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(calls(post, `${PATH}/previews`)).toHaveLength(1);
    expect(calls(post, `${PATH}/previews`)[0][1]).toEqual({ expectedVersion: 4 });
    expect(calls(post, `${PATH}/calculation`)).toHaveLength(0);
    expect(put).not.toHaveBeenCalled();
    expect(within(banner).getByText(P.title)).toBeInTheDocument();
    // Bảng so sánh: số xe 1 → 2 (ô mới in đậm), cột "Đang lưu" và "Kết quả mới"
    const table = within(banner).getByRole("table", { name: P.compareAria });
    const vehicles = within(table).getByRole("row", { name: new RegExp(P.vehicles) });
    const cells = within(vehicles).getAllByRole("cell");
    expect(cells.map((cell) => cell.textContent)).toEqual([P.vehicles, "1", "2"]);
    expect(cells[2]).toHaveClass("font-semibold");
    expect(within(table).getByRole("columnheader", { name: P.colSaved })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: P.colPreview })).toBeInTheDocument();
  });

  it("'Lưu kết quả này' is the primary button; it sends the preview's baseVersion to /acceptance and leaves preview mode", async () => {
    const { user, banner, post, get } = await openPreview();
    const save = within(banner).getByRole("button", { name: P.save });
    expect(save).toHaveClass("bg-brand");
    const before = calls(get, PATH).length;
    await user.click(save);
    await waitFor(() =>
      expect(calls(post, `${PATH}/previews/${PREVIEW_ID}/acceptance`)).toHaveLength(1),
    );
    expect(calls(post, `${PATH}/previews/${PREVIEW_ID}/acceptance`)[0][1]).toEqual({
      expectedVersion: 4,
    });
    await waitFor(() => expect(screen.queryByRole("region", { name: P.title })).toBeNull());
    expect(calls(get, PATH).length).toBeGreaterThan(before);
  });

  it("'Bỏ, giữ bản cũ' leaves at once (no dialog), deletes the preview and keeps the saved plan", async () => {
    const { user, banner, post } = await openPreview();
    await user.click(within(banner).getByRole("button", { name: P.discard }));
    expect(screen.queryByRole("region", { name: P.title })).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.delete).toHaveBeenCalledWith(`${PATH}/previews/${PREVIEW_ID}`);
    expect(calls(post, `${PATH}/previews/${PREVIEW_ID}/acceptance`)).toHaveLength(0);
    // Bản đang lưu: một xe
    expect(await screen.findByTestId("viewer")).toHaveTextContent("3D xe #1");
    expect(screen.queryAllByRole("button", { name: /Xe #\d/ })).toHaveLength(1);
  });

  it("is read-only while previewing: no header actions, no vehicle-card buttons, no print link, no 'Đối chiếu' tab", async () => {
    await openPreview();
    expect(screen.queryByRole("button", { name: L.actions.more })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.actions.confirm })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.actions.recalculate })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.actions.changeVehicle })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: LOAD_PLAN_PRINT_LABELS.printButton })).toBeNull();
    expect(screen.queryByRole("tab", { name: L.tabs.reconciliation })).not.toBeInTheDocument();
    // Không có câu "chỉ có quyền xem" — người dùng vẫn có quyền, chỉ đang xem kết quả chưa lưu
    expect(screen.queryByText(L.viewOnly)).not.toBeInTheDocument();
  });

  it("the view toggle switches the body between the new result (2 vehicles) and the saved plan (1 vehicle)", async () => {
    const { user, banner } = await openPreview();
    // Mặc định "Kết quả mới": hai xe
    expect(await screen.findAllByRole("button", { name: /Xe #\d/ })).toHaveLength(2);
    await user.click(within(banner).getByRole("radio", { name: P.viewSaved }));
    await waitFor(() =>
      expect(screen.queryAllByRole("button", { name: /Xe #\d/ })).toHaveLength(1),
    );
    expect(await screen.findByTestId("viewer")).toHaveTextContent("3D xe #1");
    // Vẫn chỉ xem: nút lưu còn đó, không nút ghi
    expect(within(banner).getByRole("button", { name: P.save })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.actions.recalculate })).not.toBeInTheDocument();
    await user.click(within(banner).getByRole("radio", { name: P.viewPreview }));
    expect(await screen.findAllByRole("button", { name: /Xe #\d/ })).toHaveLength(2);
  });

  it("an expired result cannot be saved: the banner warns, 'Lưu kết quả này' is gone, 'Tính lại' calculates again on the latest version", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(ACTORS.dispatcher);
    latest.preview = previewFixture({ expiresAt: new Date(Date.now() - 1000).toISOString() });
    await user.click(
      (await planAction(user, L.actions.calculate).then(
        (button) => button ?? screen.findByRole("button", { name: L.actions.calculate }),
      )) as HTMLElement,
    );
    const banner = await screen.findByRole("region", { name: P.title });
    expect(await within(banner).findByText(P.expired)).toBeInTheDocument();
    expect(within(banner).queryByRole("button", { name: P.save })).toBeNull();
    latest.preview = previewFixture();
    await user.click(within(banner).getByRole("button", { name: P.retry }));
    await waitFor(() => expect(calls(post, `${PATH}/previews`)).toHaveLength(2));
    expect(calls(post, `${PATH}/previews`)[1][1]).toEqual({ expectedVersion: 4 });
    await waitFor(() => expect(within(banner).queryByText(P.expired)).toBeNull());
    expect(within(banner).getByRole("button", { name: P.save })).toBeInTheDocument();
  });

  it("saving a result the plan has moved past (409 LOAD_PLAN_PREVIEW_STALE) leaves preview mode and says nothing was saved", async () => {
    const { user, banner, post } = await openPreview();
    post.mockRejectedValueOnce(new ApiError(409, "LOAD_PLAN_PREVIEW_STALE", "stale"));
    await user.click(within(banner).getByRole("button", { name: P.save }));
    expect(await screen.findByText(P.acceptStale)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: P.title })).toBeNull();
  });

  it("a lost connection while saving keeps the result and says to retry; the retry saves it", async () => {
    const { user, banner, post } = await openPreview();
    post.mockRejectedValueOnce(new ApiError(0, "NETWORK_ERROR", "offline"));
    await user.click(within(banner).getByRole("button", { name: P.save }));
    expect(await within(banner).findByText(P.saveNetwork)).toBeInTheDocument();
    await user.click(within(banner).getByRole("button", { name: P.save }));
    await waitFor(() => expect(screen.queryByRole("region", { name: P.title })).toBeNull());
    expect(calls(post, `${PATH}/previews/${PREVIEW_ID}/acceptance`)).toHaveLength(2);
  });

  it("a plan with no vehicle calculates and saves at once (no preview)", async () => {
    const user = userEvent.setup();
    const draft = planFixture({
      status: "DRAFT",
      vehicles: [],
      packages: [],
      packageCount: 0,
      placedCount: 0,
      calculatedAt: null,
    });
    const { post } = renderDetail(ACTORS.dispatcher, draft);
    await user.click(
      (await screen.findAllByRole("button", { name: L.actions.calculate }))[0] as HTMLElement,
    );
    await waitFor(() => expect(calls(post, `${PATH}/calculation`)).toHaveLength(1));
    expect(calls(post, `${PATH}/previews`)).toHaveLength(0);
    expect(screen.queryByRole("region", { name: P.title })).toBeNull();
  });

  it("leaving the page with an unsaved result deletes it (best effort)", async () => {
    const { banner } = await openPreview();
    expect(banner).toBeInTheDocument();
    cleanup();
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith(`${PATH}/previews/${PREVIEW_ID}`));
  });
});
