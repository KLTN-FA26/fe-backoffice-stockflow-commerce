import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  LOAD_ESTIMATE_PERMISSIONS,
  LOAD_PLAN_ERROR_MESSAGES,
  LOAD_PLAN_MODE_HINTS,
  UI_LABELS,
} from "@/constants";
import { PERMISSION_UI } from "@/constants/permissions";
import { ApiError } from "@/lib/api/error";

import { apiEstimate } from "../../__fixtures__/estimate";
import { LAYOUT_PICKUP_KIT } from "../../__fixtures__/layouts";
import {
  PLAN_ID,
  SHIPMENT_ID,
  VEHICLE_TYPE_ID,
  WAREHOUSE_ID,
  candidateFixture,
  planFixture,
  unplacedParcel,
} from "../../__fixtures__/plans";
import {
  LOAD_PLAN_ACTORS as ACTORS,
  bePage,
  mockLoadPlanApi as mockAnyWarehouses,
  renderLoadPlanScreen,
} from "../../__fixtures__/render-plan";
import { clearCreatePlanRequestId } from "../../request-ids";
import { LoadPlanCreate } from "./LoadPlanCreate";

import type { TestActor } from "../../__fixtures__/render-plan";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const L = UI_LABELS.loadPlan.createForm;
const PATH = "/fulfillment/load-plans";
const VEHICLE_TYPES = "/fulfillment/vehicle-types";
const CANDIDATES = "/fulfillment/load-plan-candidates";

const HN = { id: WAREHOUSE_ID, prefix: "HN", name: "Kho Hà Nội", status: "ACTIVE" };
const DNI = { id: "WH-DNI-01", prefix: "DNI", name: "Kho Đồng Nai", status: "ACTIVE" };

/** Mặc định chỉ một kho (HN) — các test của màn không bàn chuyện nhiều kho; test nhiều kho truyền danh mục riêng. */
const mockLoadPlanApi: typeof mockAnyWarehouses = (actor, routes = {}) =>
  mockAnyWarehouses(actor, {
    ...routes,
    get: { "/warehouses": () => bePage([HN]), ...routes.get },
  });

const vehicleType = {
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
};

beforeEach(() => {
  clearCreatePlanRequestId();
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  push.mockClear();
});

const OTHER_SHIPMENT = candidateFixture({
  shipmentId: "22222222-0000-4000-8000-000000000009",
  code: "SO-20261004-000002-S1",
  orderId: "order-2",
  orderNumber: "SO-20261004-000002",
  readyAt: "2026-10-21T01:30:00Z",
});

const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 100,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

/** Mặc định hai lô ứng viên: không lô nào được chọn sẵn (một lô duy nhất mới được chọn sẵn — R6). */
function renderCreate(
  actor: TestActor,
  calc: () => unknown = () => planFixture({ version: 5 }),
  candidate = candidateFixture(),
  candidates: unknown[] = [candidate, OTHER_SHIPMENT],
  extraGet: Record<string, () => unknown> = {},
) {
  const spies = mockLoadPlanApi(actor, {
    get: {
      [CANDIDATES]: () => candidates,
      [VEHICLE_TYPES]: () => page([vehicleType]),
      ...extraGet,
    },
    post: {
      [PATH]: () => planFixture({ status: "DRAFT", version: 0, vehicles: [] }),
      [`${PATH}/${PLAN_ID}/calculation`]: calc,
    },
  });
  renderLoadPlanScreen(<LoadPlanCreate />);
  return spies;
}

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("checkbox", { name: `${L.shipmentCode} ${candidateFixture().code}` }),
  );
  await user.click(await screen.findByRole("checkbox", { name: /Pickup truck/ }));
  await user.click(screen.getByRole("button", { name: L.submit }));
  return user;
}

describe("LoadPlanCreate — lập kế hoạch rồi tính xếp xe", () => {
  it("lists the candidate shipments of the warehouse, whole, with the active vehicle types", async () => {
    const { get } = renderCreate(ACTORS.dispatcher);
    expect(await screen.findByText(candidateFixture().code)).toBeInTheDocument();
    expect(await screen.findByText(/Pickup truck/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Huỷ" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.loadPlans.list,
    );
    const params = get.mock.calls.find(([url]) => url === CANDIDATES)?.[1]?.params;
    expect(params).toMatchObject({ warehouseId: WAREHOUSE_ID });
    expect(get.mock.calls.find(([url]) => url === VEHICLE_TYPES)?.[1]?.params).toMatchObject({
      status: "ACTIVE",
    });
  });

  it("only the customers' shipments are a source: no sourceType asked or sent (BE: sourceType is ORDER only)", async () => {
    const { get, post } = renderCreate(ACTORS.dispatcher);
    expect(await screen.findByText(candidateFixture().code)).toBeInTheDocument();
    expect(
      get.mock.calls.some(
        ([, config]) => (config?.params as { sourceType?: string } | undefined)?.sourceType,
      ),
    ).toBe(false);
    await fillAndSubmit();
    await waitFor(() => expect(post).toHaveBeenCalledWith(PATH, expect.anything()));
    const body = post.mock.calls.find(([url]) => url === PATH)?.[1] as Record<string, unknown>;
    expect(body).not.toHaveProperty("sourceType");
    expect(body).not.toHaveProperty("transferOrderIds");
  });

  it("every vehicle-type checkbox is named by its Vietnamese name; the code is only the hover hint (R3), shown above the card", async () => {
    const user = userEvent.setup();
    renderCreate(ACTORS.dispatcher);
    const box = await screen.findByRole("checkbox", { name: "Pickup truck" });
    expect(box).toBeInTheDocument();
    const card = box.closest("label") as HTMLElement;
    // Not the browser's own `title` tooltip: it opens at the pointer and covers the type name
    expect(card).not.toHaveAttribute("title");
    expect(screen.queryByText(/PICKUP/)).not.toBeInTheDocument();
    await user.hover(card);
    const hint = await screen.findByRole("tooltip");
    expect(hint).toHaveTextContent("PICKUP");
    expect(document.querySelector("[data-slot=tooltip-content]")).toHaveAttribute(
      "data-side",
      "top",
    );
  });

  it("shows the 'Hàng đã chọn' summary with totals only once a shipment is selected, and hides the fleet count", async () => {
    const user = userEvent.setup();
    renderCreate(ACTORS.dispatcher);
    await screen.findByRole("checkbox", { name: "Pickup truck" });
    expect(screen.queryByText(L.cargoTitle + ":")).not.toBeInTheDocument();
    expect(screen.queryByText(/10 xe/)).not.toBeInTheDocument();
    await user.click(
      await screen.findByRole("checkbox", { name: `${L.shipmentCode} ${candidateFixture().code}` }),
    );
    const summary = (await screen.findByText(L.cargoTitle + ":")).closest("div") as HTMLElement;
    expect(summary).toHaveTextContent(L.cargoShipments(1));
    expect(summary).toHaveTextContent("201 kg");
    expect(summary).toHaveTextContent("8 m³");
    expect(summary).toHaveTextContent(L.cargoEstimateHint);
  });

  it("7 cartons of 60×40×50 (0.84 m³, under the pickup's 0.855 m³) put the pickup under 'phải dùng nhiều xe', not in 'chở hết một xe'", async () => {
    const packages = Array.from({ length: 7 }, (_, i) => ({
      ...unplacedParcel("NO_SPACE", i + 1),
      unplacedReason: null,
      lengthMm: 600,
      widthMm: 400,
      heightMm: 500,
      weightKg: 8.6,
    }));
    const candidate = candidateFixture({
      packages,
      packageCount: 7,
      weightKg: 60.2,
      volumeMm3: 7 * 600 * 400 * 500,
    });
    const truck = {
      ...vehicleType,
      vehicleTypeId: "33333333-0000-4000-8000-0000000000aa",
      code: "TRUCK-1T25",
      name: "Xe tải 1,25 tấn",
      kind: "TRUCK",
      innerLengthMm: 3100,
      innerWidthMm: 1600,
      innerHeightMm: 1600,
      maxPayloadKg: 1250,
    };
    renderCreate(ACTORS.dispatcher, undefined, candidate, [candidate], {
      [VEHICLE_TYPES]: () => page([vehicleType, truck]),
    });
    const others = await screen.findByText(L.vehicleTypesOthers);
    const pickupBox = await screen.findByRole("checkbox", { name: "Pickup truck" });
    const truckBox = screen.getByRole("checkbox", { name: "Xe tải 1,25 tấn" });
    // Truck first (holds all in one vehicle), then the note, then the pickup
    expect(
      truckBox.compareDocumentPosition(others) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      others.compareDocumentPosition(pickupBox) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("a warehouse outside the caller's scope (403 on the candidates) says so instead of a generic failure", async () => {
    mockLoadPlanApi(ACTORS.dispatcher, {
      get: {
        [CANDIDATES]: () => {
          throw new ApiError(403, "OUT_OF_DATA_SCOPE", "Not authorised for this data");
        },
        [VEHICLE_TYPES]: () => ({
          items: [vehicleType],
          page: 0,
          size: 100,
          totalElements: 1,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        }),
      },
    });
    renderLoadPlanScreen(<LoadPlanCreate />);
    expect(await screen.findByText(LOAD_PLAN_ERROR_MESSAGES.OUT_OF_DATA_SCOPE)).toBeInTheDocument();
  });

  it("shows the LP-4 hint and the parcels another plan holds", async () => {
    mockLoadPlanApi(ACTORS.dispatcher, {
      get: {
        [CANDIDATES]: () => [candidateFixture({ packagesInOtherPlans: 5 })],
        [VEHICLE_TYPES]: () => ({
          items: [vehicleType],
          page: 0,
          size: 100,
          totalElements: 1,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        }),
      },
    });
    renderLoadPlanScreen(<LoadPlanCreate />);
    expect(await screen.findByText(L.partialNotAllowed)).toBeInTheDocument();
    expect(screen.getByText(L.inOtherPlans(5))).toBeInTheDocument();
  });

  it("creates the plan (client requestId, inputs), then calculates with its version, then opens the detail", async () => {
    const { post } = renderCreate(ACTORS.dispatcher);
    await fillAndSubmit();
    await waitFor(() => expect(push).toHaveBeenCalledWith(ADMIN_ROUTES.loadPlans.detail(PLAN_ID)));
    const [createUrl, createBody] = post.mock.calls[0];
    expect(createUrl).toBe(PATH);
    expect(createBody).toMatchObject({
      warehouseId: WAREHOUSE_ID,
      shipmentIds: [SHIPMENT_ID],
      vehicleTypeIds: [VEHICLE_TYPE_ID],
      selectionMode: "SINGLE_TYPE",
    });
    expect((createBody as { requestId: string }).requestId).toMatch(/^[0-9a-f-]{36}$/);
    const [calcUrl, calcBody] = post.mock.calls[1];
    expect(calcUrl).toBe(`${PATH}/${PLAN_ID}/calculation`);
    expect(calcBody).toEqual({ expectedVersion: 0 });
  });

  it("item 6/7: the five modes are one row of buttons with ONE hint (the selected mode's); no 'Chỉnh tay' note", async () => {
    const user = userEvent.setup();
    renderCreate(ACTORS.dispatcher);
    const radios = await screen.findAllByRole("radio");
    expect(radios.map((radio) => radio.textContent)).toEqual([
      "Một loại xe",
      "Ít xe nhất",
      "Giữ nguyên dòng",
      "Ưu tiên + hàng chèn",
      "Vượt sức chứa",
    ]);
    expect(screen.getByRole("radio", { name: "Một loại xe" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByText(LOAD_PLAN_MODE_HINTS.SINGLE_TYPE)).toBeInTheDocument();
    expect(screen.queryByText(LOAD_PLAN_MODE_HINTS.KEEP_LINES)).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Giữ nguyên dòng" }));
    expect(screen.getByText(LOAD_PLAN_MODE_HINTS.KEEP_LINES)).toBeInTheDocument();
    expect(screen.queryByText(LOAD_PLAN_MODE_HINTS.SINGLE_TYPE)).not.toBeInTheDocument();
    expect(screen.queryByText(/Chỉnh tay\): làm ở trang kế hoạch/)).not.toBeInTheDocument();
  });

  it("items 3/4: no helper lines under the shipments or the vehicle types; the card shows size, volume and payload but no fleet count", async () => {
    renderCreate(ACTORS.dispatcher);
    expect(await screen.findByRole("heading", { name: /Lô giao chờ xuất/ })).toBeInTheDocument();
    expect(screen.queryByText(/Chọn nguyên lô/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Chọn các loại xe được dùng/)).not.toBeInTheDocument();
    expect(await screen.findByText(/1,5 × 1,1 × 0,5 m = 0,9 m³ · 800 kg$/)).toBeInTheDocument();
    expect(screen.queryByText(/ 10 xe/)).not.toBeInTheDocument();
    expect(screen.queryByText(/xe sẵn có/)).not.toBeInTheDocument();
  });

  it("RTM-LPGROUP: 'Ưu tiên + hàng chèn' shows a tick per order line of the chosen shipments, main cargo by default; the ticked lines are sent", async () => {
    const base = candidateFixture();
    const half = Math.ceil(base.packages.length / 2);
    const candidate = candidateFixture({
      packages: base.packages.map((p, i) => ({
        ...p,
        orderLineId: i < half ? "LINE-A" : "LINE-B",
        partName: i < half ? "SKU-A" : "SKU-B",
      })),
    });
    const { post } = renderCreate(ACTORS.dispatcher, undefined, candidate);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: `${L.shipmentCode} ${candidate.code}` }),
    );
    expect(screen.queryByText(L.fillTitle)).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Ưu tiên \+ hàng chèn/ }));
    const lineA = await screen.findByRole("checkbox", {
      name: L.fillAria(candidate.code, "SKU-A"),
    });
    const lineB = screen.getByRole("checkbox", { name: L.fillAria(candidate.code, "SKU-B") });
    expect(lineA).not.toBeChecked();
    expect(lineB).not.toBeChecked();
    expect(
      screen.getByText(L.fillLine(candidate.code, "SKU-B", base.packages.length - half)),
    ).toBeInTheDocument();
    await user.click(lineB);
    await user.click(await screen.findByRole("checkbox", { name: /Pickup truck/ }));
    await user.click(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1]).toMatchObject({
      selectionMode: "PRIORITY_FILL",
      fillOrderLineIds: ["LINE-B"],
    });
  });

  it("another mode sends no filler lines, even after ticking some under 'Ưu tiên + hàng chèn'", async () => {
    const base = candidateFixture();
    const candidate = candidateFixture({
      packages: base.packages.map((p) => ({ ...p, orderLineId: "LINE-A", partName: "SKU-A" })),
    });
    const { post } = renderCreate(ACTORS.dispatcher, undefined, candidate);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: `${L.shipmentCode} ${candidate.code}` }),
    );
    await user.click(screen.getByRole("radio", { name: /Ưu tiên \+ hàng chèn/ }));
    await user.click(
      await screen.findByRole("checkbox", { name: L.fillAria(candidate.code, "SKU-A") }),
    );
    await user.click(screen.getByRole("radio", { name: /Một loại xe/ }));
    await user.click(await screen.findByRole("checkbox", { name: /Pickup truck/ }));
    await user.click(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(
      (post.mock.calls[0][1] as { fillOrderLineIds?: unknown }).fillOrderLineIds,
    ).toBeUndefined();
  });

  it("sends the chosen mode (KEEP_LINES)", async () => {
    const { post } = renderCreate(ACTORS.dispatcher);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: /Giữ nguyên dòng/ }));
    await user.click(
      await screen.findByRole("checkbox", { name: `${L.shipmentCode} ${candidateFixture().code}` }),
    );
    await user.click(await screen.findByRole("checkbox", { name: /Pickup truck/ }));
    await user.click(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1]).toMatchObject({ selectionMode: "KEEP_LINES" });
  });

  it("sends the chosen mode (FEWEST_VEHICLES)", async () => {
    const { post } = renderCreate(ACTORS.dispatcher);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: /Ít xe nhất/ }));
    await user.click(
      await screen.findByRole("checkbox", { name: `${L.shipmentCode} ${candidateFixture().code}` }),
    );
    await user.click(await screen.findByRole("checkbox", { name: /Pickup truck/ }));
    await user.click(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1]).toMatchObject({ selectionMode: "FEWEST_VEHICLES" });
  });

  it("R7: with nothing chosen the create button is locked and says what is missing, no request", async () => {
    const { post } = renderCreate(ACTORS.dispatcher);
    const user = userEvent.setup();
    await screen.findByText(candidateFixture().code);
    const button = screen.getByRole("button", { name: L.submit });
    expect(button).toBeDisabled();
    expect(
      screen.getByText(`${L.missingPrefix}: ${L.missingShipments}, ${L.missingVehicleTypes}`),
    ).toBeInTheDocument();
    await user.click(button);
    expect(post).not.toHaveBeenCalled();
    // Chọn lô + loại xe thì dòng "Còn thiếu" biến mất và nút mở
    await user.click(
      screen.getByRole("checkbox", { name: `${L.shipmentCode} ${candidateFixture().code}` }),
    );
    await user.click(await screen.findByRole("checkbox", { name: /Pickup truck/ }));
    expect(button).toBeEnabled();
    expect(screen.queryByText(new RegExp(`^${L.missingPrefix}`))).not.toBeInTheDocument();
  });

  it("S16-2 (BE PR #488): customer and province columns appear only when the BE sends them, and the search covers them", async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 5 }, (_, i) =>
      candidateFixture({
        shipmentId: `s-${i}`,
        code: `SO-2026110${i}-S1`,
        orderNumber: `SO-2026110${i}`,
        customerName: i === 3 ? "Quán Trà Sữa Mây" : `Khách ${i}`,
        deliveryProvinceName: i === 3 ? "Đà Nẵng" : "Hà Nội",
      }),
    );
    renderCreate(ACTORS.dispatcher, undefined, undefined, many);
    await screen.findByText("SO-20261100-S1");
    expect(screen.getByRole("columnheader", { name: L.customer })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: L.province })).toBeInTheDocument();
    expect(screen.getByText("Quán Trà Sữa Mây")).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: L.searchPlaceholder }), "đà nẵng");
    expect(
      screen.getAllByRole("checkbox", { name: new RegExp(`^${L.shipmentCode} `) }),
    ).toHaveLength(1);
    expect(screen.getByText("SO-20261103-S1")).toBeInTheDocument();
    await user.clear(screen.getByRole("searchbox", { name: L.searchPlaceholder }));
    await user.type(screen.getByRole("searchbox", { name: L.searchPlaceholder }), "trà sữa");
    expect(
      screen.getAllByRole("checkbox", { name: new RegExp(`^${L.shipmentCode} `) }),
    ).toHaveLength(1);
  });

  it("before BE #488 (no customer / province fields) the table has no empty columns", async () => {
    renderCreate(ACTORS.dispatcher);
    await screen.findByText(candidateFixture().code);
    expect(screen.queryByRole("columnheader", { name: L.customer })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: L.province })).not.toBeInTheDocument();
  });

  it("S16-4 (BE PR #488): the filler list shows the product name next to the SKU when present", async () => {
    const base = candidateFixture();
    const candidate = candidateFixture({
      packages: base.packages.map((p) => ({
        ...p,
        orderLineId: "LINE-A",
        partName: "SKU-A",
        productName: "Ly giấy 2 lớp 12oz",
      })),
    });
    renderCreate(ACTORS.dispatcher, undefined, candidate);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: `${L.shipmentCode} ${candidate.code}` }),
    );
    await user.click(screen.getByRole("radio", { name: /Ưu tiên \+ hàng chèn/ }));
    expect(
      await screen.findByText(
        L.fillLine(candidate.code, "SKU-A", base.packages.length, "Ly giấy 2 lớp 12oz"),
      ),
    ).toBeInTheDocument();
  });

  it("S01-17: more shipments than a plan can take → the limit is said, and 'select all' takes the earliest ones", async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 201 }, (_, i) =>
      candidateFixture({
        shipmentId: `s-${i}`,
        code: `SO-${String(i).padStart(4, "0")}-S1`,
        orderNumber: `SO-${String(i).padStart(4, "0")}`,
        readyAt: new Date(Date.UTC(2026, 9, 22, 0, 0, 200 - i)).toISOString(),
      }),
    );
    const { post } = renderCreate(ACTORS.dispatcher, undefined, undefined, many);
    expect(await screen.findByText(L.overLimit(201, 200))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.selectFirst(200) }));
    expect(screen.getByText(/Đã chọn 200 lô/)).toBeInTheDocument();
    // Lô sẵn sàng muộn nhất (i = 0) là lô thứ 201: không được chọn
    expect(
      screen.getByRole("checkbox", { name: `${L.shipmentCode} SO-0000-S1` }),
    ).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: `${L.shipmentCode} SO-0001-S1` })).toBeChecked();
    expect(post).not.toHaveBeenCalled();
  });

  it("R6: exactly one shipment to plan (in any warehouse) has it chosen already", async () => {
    renderCreate(ACTORS.dispatcher, undefined, undefined, [candidateFixture()]);
    const box = await screen.findByRole("checkbox", {
      name: `${L.shipmentCode} ${candidateFixture().code}`,
    });
    await waitFor(() => expect(box).toBeChecked());
    expect(screen.getByText(/Đã chọn 1 lô/)).toBeInTheDocument();
  });

  it("the shipments are sorted by ready time, earliest first", async () => {
    renderCreate(ACTORS.dispatcher);
    await screen.findByText(candidateFixture().code);
    const codes = screen
      .getAllByRole("checkbox", { name: new RegExp(`^${L.shipmentCode} `) })
      .map((box) => box.getAttribute("aria-label"));
    expect(codes).toEqual([
      `${L.shipmentCode} ${OTHER_SHIPMENT.code}`,
      `${L.shipmentCode} ${candidateFixture().code}`,
    ]);
  });

  it("UX-Q4: with a load estimate for the chosen shipment its vehicle type is chosen and marked; the user can still change it", async () => {
    const estimate = apiEstimate({
      sourceId: "order-1",
      vehicles: [{ ...LAYOUT_PICKUP_KIT, code: "PICKUP" }],
    });
    const estimator = {
      permissions: [...ACTORS.dispatcher.permissions, LOAD_ESTIMATE_PERMISSIONS.read],
    };
    const { post } = renderCreate(estimator, undefined, undefined, undefined, {
      "/fulfillment/load-estimates": () => estimate,
    });
    const user = userEvent.setup();
    const vehicle = await screen.findByRole("checkbox", { name: "Pickup truck" });
    expect(vehicle).not.toBeChecked();
    await user.click(
      screen.getByRole("checkbox", { name: `${L.shipmentCode} ${candidateFixture().code}` }),
    );
    await waitFor(() => expect(vehicle).toBeChecked());
    expect(screen.getByText(L.recommended)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1]).toMatchObject({ vehicleTypeIds: [VEHICLE_TYPE_ID] });
  });

  it("UX-Q4: without an estimate no vehicle type is chosen; a type the user unticked is not put back", async () => {
    renderCreate(ACTORS.dispatcher, undefined, undefined, undefined, {
      "/fulfillment/load-estimates": () => {
        throw new ApiError(404, "LOAD_ESTIMATE_NOT_FOUND", "none");
      },
    });
    const user = userEvent.setup();
    const vehicle = await screen.findByRole("checkbox", { name: "Pickup truck" });
    await user.click(
      screen.getByRole("checkbox", { name: `${L.shipmentCode} ${candidateFixture().code}` }),
    );
    expect(vehicle).not.toBeChecked();
  });

  it("UX-Q4: types that carry the whole load in one vehicle come first, smallest first; a container is last", async () => {
    const big = {
      ...vehicleType,
      vehicleTypeId: "33333333-0000-4000-8000-000000000002",
      code: "20DC",
      name: "Container 20' Dry (20DC)",
      kind: "CONTAINER",
      innerLengthMm: 5898,
      innerWidthMm: 2352,
      innerHeightMm: 2393,
      maxPayloadKg: 28200,
    };
    const mid = {
      ...vehicleType,
      vehicleTypeId: "33333333-0000-4000-8000-000000000003",
      code: "TRUCK-5T",
      name: "Box truck 5 t (xe tải 5 tấn)",
      kind: "TRUCK",
      innerLengthMm: 5200,
      innerWidthMm: 2050,
      innerHeightMm: 2050,
      maxPayloadKg: 5000,
    };
    mockLoadPlanApi(ACTORS.dispatcher, {
      get: {
        [CANDIDATES]: () => [candidateFixture(), OTHER_SHIPMENT],
        [VEHICLE_TYPES]: () => page([big, mid, vehicleType]),
      },
    });
    renderLoadPlanScreen(<LoadPlanCreate />);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: `${L.shipmentCode} ${candidateFixture().code}` }),
    );
    const names = () =>
      screen
        .getAllByRole("checkbox")
        .map((box) => box.getAttribute("aria-label") ?? "")
        .filter((label) => /Pickup|Xe tải|Container/.test(label));
    // Tải 201 kg · 8,0 m³: bán tải (0,86 m³) không chở hết trong một xe → xếp sau loại chở được; container cuối nhóm vừa
    await waitFor(() => expect(names()).toEqual(["Xe tải 5 tấn", "Pickup truck"]));
    expect(screen.getByText(L.vehicleTypesOthers)).toBeInTheDocument();
    // Container gom sau "Xem thêm" (mục 5): mở ra thì vẫn xếp cuối nhóm vừa
    await user.click(screen.getByRole("button", { name: /Xem thêm 1 loại/ }));
    expect(names()).toEqual(["Xe tải 5 tấn", "Container 20' Dry", "Pickup truck"]);
  });

  it("with no shipment ticked, one tidy order: pickup, then trucks, then containers, each with kg and m3", async () => {
    const big = {
      ...vehicleType,
      vehicleTypeId: "33333333-0000-4000-8000-000000000002",
      code: "20DC",
      name: "Container 20' Dry (20DC)",
      kind: "CONTAINER",
      innerLengthMm: 5898,
      innerWidthMm: 2352,
      innerHeightMm: 2393,
      maxPayloadKg: 28200,
    };
    const mid = {
      ...vehicleType,
      vehicleTypeId: "33333333-0000-4000-8000-000000000003",
      code: "TRUCK-5T",
      name: "Box truck 5 t (xe tải 5 tấn)",
      kind: "TRUCK",
      innerLengthMm: 5200,
      innerWidthMm: 2050,
      innerHeightMm: 2050,
      maxPayloadKg: 5000,
    };
    mockLoadPlanApi(ACTORS.dispatcher, {
      get: {
        [CANDIDATES]: () => [],
        [VEHICLE_TYPES]: () => page([big, mid, vehicleType]),
      },
    });
    renderLoadPlanScreen(<LoadPlanCreate />);
    const user = userEvent.setup();
    await screen.findByRole("checkbox", { name: "Pickup truck" });
    const names = () =>
      screen
        .getAllByRole("checkbox")
        .map((box) => box.getAttribute("aria-label") ?? "")
        .filter((label) => /Pickup|Xe tải|Container/.test(label));
    expect(names()).toEqual(["Pickup truck", "Xe tải 5 tấn"]);
    expect(screen.getByText(/5\.000 kg$/)).toBeInTheDocument();
    // Mục 5: container ở sau "Xem thêm n loại ▾", đóng mặc định; mở rồi thu gọn lại được
    const more = screen.getByRole("button", { name: "Xem thêm 1 loại" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    await user.click(more);
    expect(names()).toEqual(["Pickup truck", "Xe tải 5 tấn", "Container 20' Dry"]);
    await user.click(screen.getByRole("button", { name: "Thu gọn" }));
    expect(names()).toEqual(["Pickup truck", "Xe tải 5 tấn"]);
  });

  it("item 5: a ticked container stays visible while the container group is collapsed", async () => {
    const container = {
      ...vehicleType,
      vehicleTypeId: "33333333-0000-4000-8000-000000000002",
      code: "20DC",
      name: "Container 20' Dry (20DC)",
      kind: "CONTAINER",
      innerLengthMm: 5898,
      innerWidthMm: 2352,
      innerHeightMm: 2393,
      maxPayloadKg: 28200,
    };
    mockLoadPlanApi(ACTORS.dispatcher, {
      get: { [CANDIDATES]: () => [], [VEHICLE_TYPES]: () => page([container, vehicleType]) },
    });
    renderLoadPlanScreen(<LoadPlanCreate />);
    const user = userEvent.setup();
    // Chưa chọn: container nằm sau nút
    await screen.findByRole("checkbox", { name: "Pickup truck" });
    expect(screen.queryByRole("checkbox", { name: "Container 20' Dry" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xem thêm 1 loại" }));
    await user.click(screen.getByRole("checkbox", { name: "Container 20' Dry" }));
    await user.click(screen.getByRole("button", { name: "Thu gọn" }));
    // Đã chọn: vẫn hiện khi thu gọn, và không còn gì để "Xem thêm"
    expect(screen.getByRole("checkbox", { name: "Container 20' Dry" })).toBeChecked();
    expect(screen.queryByRole("button", { name: /Xem thêm/ })).not.toBeInTheDocument();
  });

  it("a retry after a lost response reuses the SAME requestId (idempotent create)", async () => {
    const { post } = renderCreate(ACTORS.dispatcher);
    post.mockRejectedValueOnce(new ApiError(0, "NETWORK_ERROR", "offline"));
    const user = await fillAndSubmit();
    expect(await screen.findByText(L.errorTitle)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    const ids = post.mock.calls
      .filter(([url]) => url === PATH)
      .map(([, body]) => (body as { requestId: string }).requestId);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
  });

  it("CONFLICT (requestId already used elsewhere) is explained and the retry gets a NEW requestId", async () => {
    const { post } = renderCreate(ACTORS.dispatcher);
    post.mockRejectedValueOnce(new ApiError(409, "CONFLICT", "Conflicting state"));
    const user = await fillAndSubmit();
    expect(await screen.findByText(LOAD_PLAN_ERROR_MESSAGES.CONFLICT)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    const ids = post.mock.calls
      .filter(([url]) => url === PATH)
      .map(([, body]) => (body as { requestId: string }).requestId);
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("BE refusals (BR-09 taken) are shown in Vietnamese and nothing is calculated", async () => {
    const { post } = renderCreate(ACTORS.dispatcher);
    post.mockRejectedValueOnce(new ApiError(409, "LOAD_PLAN_PACKAGE_TAKEN", "A package ..."));
    const user = await fillAndSubmit();
    expect(
      await screen.findByText(LOAD_PLAN_ERROR_MESSAGES.LOAD_PLAN_PACKAGE_TAKEN),
    ).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
    // The BE refused outright (no plan made): the next try must NOT replay the refused requestId
    await user.click(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    const ids = post.mock.calls
      .filter(([url]) => url === PATH)
      .map(([, body]) => (body as { requestId: string }).requestId);
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("when the plan is created but the calculation fails, it still opens the draft", async () => {
    const { post } = renderCreate(ACTORS.dispatcher, () => {
      throw new ApiError(409, "LOAD_PLAN_EMPTY", "nothing");
    });
    await fillAndSubmit();
    await waitFor(() => expect(push).toHaveBeenCalledWith(ADMIN_ROUTES.loadPlans.detail(PLAN_ID)));
    expect(post).toHaveBeenCalledTimes(2);
  });
});

describe("LoadPlanCreate — cổng quyền", () => {
  it("needs :CREATE: a view-only user sees a no-permission message and no form", async () => {
    renderCreate(ACTORS.viewOnly);
    expect(await screen.findByText(UI_LABELS.loadPlan.noCreateTitle)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.submit })).not.toBeInTheDocument();
  });

  it("without VIEW_PAGE the whole page is denied", async () => {
    renderCreate(ACTORS.noAccess);
    expect(await screen.findByText(PERMISSION_UI.deniedTitle)).toBeInTheDocument();
  });
});

describe("LoadPlanCreate — điền sẵn từ URL (WF-04 #8)", () => {
  const mockApi = () =>
    mockLoadPlanApi(ACTORS.dispatcher, {
      get: {
        [CANDIDATES]: () => [candidateFixture(), OTHER_SHIPMENT],
        [VEHICLE_TYPES]: () => page([vehicleType]),
      },
    });

  it("?warehouse=&shipment= → kho đó và lô đó được chọn sẵn", async () => {
    const { get } = mockApi();
    renderLoadPlanScreen(
      <LoadPlanCreate />,
      `?warehouse=${WAREHOUSE_ID}&shipment=${OTHER_SHIPMENT.shipmentId}`,
    );
    expect(
      await screen.findByRole("checkbox", { name: `${L.shipmentCode} ${OTHER_SHIPMENT.code}` }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: `${L.shipmentCode} ${candidateFixture().code}` }),
    ).not.toBeChecked();
    expect(get.mock.calls.find(([url]) => url === CANDIDATES)?.[1]?.params).toMatchObject({
      warehouseId: WAREHOUSE_ID,
    });
  });

  it("lô trong URL không còn là ứng viên (đã vào kế hoạch khác) → bỏ qua, không chọn gì", async () => {
    mockApi();
    renderLoadPlanScreen(
      <LoadPlanCreate />,
      `?warehouse=${WAREHOUSE_ID}&shipment=22222222-0000-4000-8000-0000000000ff`,
    );
    const boxes = await screen.findAllByRole("checkbox", { name: new RegExp(L.shipmentCode) });
    expect(boxes.some((box) => (box as HTMLInputElement).checked)).toBe(false);
  });
});

describe("LoadPlanCreate — không có bước chọn kho trước (owner 05/12)", () => {
  const HN_1 = candidateFixture();
  const HN_2 = candidateFixture({
    shipmentId: "22222222-0000-4000-8000-000000000003",
    code: "SO-20261004-000003-S1",
    orderId: "order-3",
    orderNumber: "SO-20261004-000003",
    readyAt: "2026-10-22T03:30:00Z",
  });
  // Lô của Đồng Nai sẵn sàng sớm nhất nên đứng đầu danh sách
  const DNI_1 = OTHER_SHIPMENT;
  const byWarehouse: Record<string, unknown[]> = { [HN.id]: [HN_1, HN_2], [DNI.id]: [DNI_1] };
  const box = (code: string) =>
    screen.findByRole("checkbox", { name: `${L.shipmentCode} ${code}` });

  function renderAll(
    actor: TestActor = ACTORS.dispatcher,
    warehouses: unknown[] = [HN, DNI],
    candidatesOf: (warehouseId: string) => unknown[] = (id) => byWarehouse[id] ?? [],
    search = "",
  ) {
    const spies = mockAnyWarehouses(actor, {
      get: {
        "/warehouses": () => bePage(warehouses),
        [CANDIDATES]: (params) => candidatesOf((params as { warehouseId: string }).warehouseId),
        [VEHICLE_TYPES]: () => page([vehicleType]),
      },
      post: {
        [PATH]: () => planFixture({ status: "DRAFT", version: 0, vehicles: [] }),
        [`${PATH}/${PLAN_ID}/calculation`]: () => planFixture({ version: 5 }),
      },
    });
    renderLoadPlanScreen(<LoadPlanCreate />, search);
    return spies;
  }

  it("lists the shipments of every warehouse with a Kho column and no warehouse picker", async () => {
    const { get } = renderAll();
    await box(DNI_1.code);
    expect(screen.getByRole("columnheader", { name: L.warehouseColumn })).toBeInTheDocument();
    const row = (code: string) => screen.getByText(code).closest("tr") as HTMLElement;
    expect(row(DNI_1.code)).toHaveTextContent("DNI · Kho Đồng Nai");
    expect(row(HN_1.code)).toHaveTextContent("HN · Kho Hà Nội");
    expect(screen.queryByRole("combobox", { name: new RegExp(L.warehouse) })).toBeNull();
    // Nothing is chosen yet and two warehouses have shipments → no export warehouse is named
    expect(screen.queryByText(/Kho xuất/)).not.toBeInTheDocument();
    const asked = get.mock.calls
      .filter(([url]) => url === CANDIDATES)
      .map(([, config]) => (config?.params as { warehouseId: string }).warehouseId);
    expect(asked.sort()).toEqual([DNI.id, HN.id]);
    for (const code of [DNI_1.code, HN_1.code, HN_2.code]) expect(await box(code)).toBeEnabled();
  });

  it("choosing the first shipment locks the export warehouse to its warehouse; other warehouses' shipments say why they are blocked", async () => {
    const user = userEvent.setup();
    renderAll();
    await user.click(await box(DNI_1.code));
    expect(
      await screen.findByText(L.exportWarehouseLocked("DNI · Kho Đồng Nai")),
    ).toBeInTheDocument();
    for (const other of [HN_1, HN_2]) {
      const blocked = await box(other.code);
      expect(blocked).toBeDisabled();
      expect(blocked).toHaveAccessibleDescription(L.otherWarehouse);
    }
    expect(await box(DNI_1.code)).toBeEnabled();
  });

  it("unselecting every shipment unlocks the warehouse again", async () => {
    const user = userEvent.setup();
    renderAll();
    await user.click(await box(HN_1.code));
    expect(await screen.findByText(L.exportWarehouseLocked("HN · Kho Hà Nội"))).toBeInTheDocument();
    expect(await box(DNI_1.code)).toBeDisabled();
    // Still locked while one shipment of the warehouse is ticked
    await user.click(await box(HN_2.code));
    await user.click(await box(HN_1.code));
    expect(await box(DNI_1.code)).toBeDisabled();
    await user.click(await box(HN_2.code));
    expect(await box(DNI_1.code)).toBeEnabled();
    expect(screen.queryByText(/Kho xuất/)).not.toBeInTheDocument();
  });

  it("creates the plan for the warehouse of the chosen shipments (no warehouse step)", async () => {
    const user = userEvent.setup();
    const { post } = renderAll();
    await user.click(await box(DNI_1.code));
    await user.click(await screen.findByRole("checkbox", { name: /Pickup truck/ }));
    await user.click(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(PATH, expect.anything()));
    expect(post.mock.calls[0][1]).toMatchObject({
      warehouseId: DNI.id,
      shipmentIds: [DNI_1.shipmentId],
    });
  });

  it("with nothing chosen the button only asks for shipments and vehicle types — never a warehouse", async () => {
    renderAll();
    await box(DNI_1.code);
    expect(
      screen.getByText(`${L.missingPrefix}: ${L.missingShipments}, ${L.missingVehicleTypes}`),
    ).toBeInTheDocument();
  });

  it("only one warehouse has shipments → it is the export warehouse without choosing anything", async () => {
    renderAll(ACTORS.dispatcher, [HN, DNI], (id) => (id === HN.id ? [HN_1, HN_2] : []));
    expect(await screen.findByText(L.exportWarehouseOnly("HN · Kho Hà Nội"))).toBeInTheDocument();
    expect(await box(HN_1.code)).toBeEnabled();
    expect(await box(HN_2.code)).toBeEnabled();
    expect(screen.queryByText(L.exportWarehouseLocked("HN · Kho Hà Nội"))).not.toBeInTheDocument();
  });

  it("'Chọn tất cả' takes the shipments of ONE warehouse — the locked one, else that of the earliest shipment", async () => {
    const user = userEvent.setup();
    renderAll();
    await box(HN_1.code);
    await user.click(screen.getByRole("button", { name: L.selectAll }));
    // Earliest shipment is Đồng Nai's → only it
    expect(await box(DNI_1.code)).toBeChecked();
    expect(await box(HN_1.code)).not.toBeChecked();
    await user.click(screen.getByRole("button", { name: L.clearAll }));
    await user.click(await box(HN_1.code));
    await user.click(screen.getByRole("button", { name: L.selectAll }));
    expect(await box(HN_2.code)).toBeChecked();
    expect(await box(DNI_1.code)).not.toBeChecked();
  });

  it("?warehouse=&shipment= link: the shipment is chosen and the warehouse locked to it", async () => {
    renderAll(
      ACTORS.dispatcher,
      [HN, DNI],
      (id) => byWarehouse[id] ?? [],
      `?warehouse=${DNI.id}&shipment=${DNI_1.shipmentId}`,
    );
    expect(await box(DNI_1.code)).toBeChecked();
    expect(
      await screen.findByText(L.exportWarehouseLocked("DNI · Kho Đồng Nai")),
    ).toBeInTheDocument();
    expect(await box(HN_1.code)).toBeDisabled();
  });

  it("a link warehouse missing from the directory (no warehouse read permission) is still searched", async () => {
    const { get } = renderAll(
      { permissions: ACTORS.dispatcher.permissions.filter((p) => !p.startsWith("warehouse-")) },
      [HN, DNI],
      (id) => byWarehouse[id] ?? [],
      `?warehouse=${DNI.id}&shipment=${DNI_1.shipmentId}`,
    );
    expect(await box(DNI_1.code)).toBeChecked();
    expect(get.mock.calls.some(([url]) => url === "/warehouses")).toBe(false);
    // Name unknown without the directory → the code of the warehouse is not known either; the row still reads
    expect(screen.queryByText(HN_1.code)).not.toBeInTheDocument();
  });

  it("does not choose the only shipment seen so far while another warehouse is still loading", async () => {
    let release: (rows: unknown[]) => void = () => {};
    const slow = new Promise<unknown[]>((resolve) => (release = resolve));
    renderAll(ACTORS.dispatcher, [HN, DNI], (id) => (id === HN.id ? [HN_1] : (slow as never)));
    // The list waits for every warehouse, so nothing is ticked on a half-known list
    await screen.findByLabelText(L.shipmentsTitle);
    expect(screen.queryByRole("checkbox", { name: /^Lô giao / })).not.toBeInTheDocument();
    release([DNI_1]);
    expect(await box(DNI_1.code)).not.toBeChecked();
    expect(await box(HN_1.code)).not.toBeChecked();
    expect(screen.queryByText(/Kho xuất/)).not.toBeInTheDocument();
  });

  it("a warehouse that fails (outside the scope) is skipped silently while the others list", async () => {
    renderAll(ACTORS.dispatcher, [HN, DNI], (id) => {
      if (id === DNI.id) throw new ApiError(403, "OUT_OF_DATA_SCOPE", "Not authorised");
      return byWarehouse[id] ?? [];
    });
    expect(await box(HN_1.code)).toBeEnabled();
    expect(screen.queryByText(LOAD_PLAN_ERROR_MESSAGES.OUT_OF_DATA_SCOPE)).not.toBeInTheDocument();
    expect(screen.queryByText(L.candidatesFailed)).not.toBeInTheDocument();
    // The only warehouse with shipments is HN
    expect(screen.getByText(L.exportWarehouseOnly("HN · Kho Hà Nội"))).toBeInTheDocument();
  });

  it("a warehouse-bound role searches only its assigned warehouses", async () => {
    const { get } = renderAll(
      {
        ...ACTORS.dispatcher,
        dataScope: "WAREHOUSE",
        warehouses: [{ id: DNI.id, prefix: DNI.prefix }],
      },
      [HN, DNI],
    );
    expect(await box(DNI_1.code)).toBeEnabled();
    expect(screen.queryByText(HN_1.code)).not.toBeInTheDocument();
    const asked = get.mock.calls
      .filter(([url]) => url === CANDIDATES)
      .map(([, config]) => (config?.params as { warehouseId: string }).warehouseId);
    expect(asked).toEqual([DNI.id]);
    // Its only shipment is chosen already (R6), which locks the warehouse
    expect(screen.getByText(L.exportWarehouseLocked("DNI · Kho Đồng Nai"))).toBeInTheDocument();
  });
});
