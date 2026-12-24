/**
 * Ngăn kéo "Ước tính xếp xe" (SCRUM-287 F3): cổng quyền theo mã, tải ước tính hiện hành (GET) trước, chọn loại xe + cách
 * chọn xe rồi POST, banner thiếu dữ liệu kèm link hồ sơ hàng tồn, "Dừng do hết thời gian tính", kiện chưa xếp và lỗi
 * bằng tiếng Việt. Khung 3D (three / WebGL) được thay bằng một nút giả — jsdom không có WebGL.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { INVENTORY_ITEM_PERMISSIONS, ORDER_DELIVERY_BATCH_PERMISSIONS } from "@/constants";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import {
  apiEstimate,
  apiIncompleteEstimate,
  apiTwoVehicleEstimate,
  apiVehicleTypePage,
  ORDER_ID,
  WAREHOUSE_ID,
} from "../../__fixtures__/estimate";
import {
  ESTIMATE_PERMISSION_SETS,
  mockEstimateGet,
  renderWithEstimateProviders,
} from "../../__fixtures__/render-estimate";

import { LoadEstimateButton } from "./LoadEstimateButton";

import type { PermissionCode } from "@/lib/auth";

vi.mock("../viewer/VehicleViewer", () => ({
  VehicleViewer: ({ layout }: { layout: { seq: number; code: string; boxes: unknown[] } }) => (
    <div data-testid="viewer" data-seq={layout.seq} data-code={layout.code}>
      {layout.boxes.length} thùng
    </div>
  ),
}));

afterEach(() => vi.restoreAllMocks());

const CURRENT = "/fulfillment/load-estimates";
const TYPES = "/fulfillment/vehicle-types";

const notFound = () => {
  throw new ApiError(404, "LOAD_ESTIMATE_NOT_FOUND", "x");
};

async function open(
  permissions: readonly PermissionCode[],
  routes: Parameters<typeof mockEstimateGet>[1],
  props: Partial<Parameters<typeof LoadEstimateButton>[0]> = {},
) {
  const get = mockEstimateGet(permissions, routes);
  await renderWithEstimateProviders(
    <LoadEstimateButton
      orderId={ORDER_ID}
      orderNumber="SO-1"
      warehouseId={null}
      released
      {...props}
    />,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Ước tính xếp xe" }));
  return { get, user, drawer: await screen.findByRole("dialog") };
}

describe("LoadEstimateButton — cổng quyền theo mã (UI-only; Backend re-check)", () => {
  it("không có READ lẫn CREATE → không hiện nút", async () => {
    mockEstimateGet(ESTIMATE_PERMISSION_SETS.none, {});
    await renderWithEstimateProviders(
      <LoadEstimateButton orderId={ORDER_ID} orderNumber="SO-1" warehouseId={null} released />,
    );
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(screen.queryByRole("button", { name: "Ước tính xếp xe" })).not.toBeInTheDocument();
  });

  it("chỉ READ → xem ước tính hiện hành, KHÔNG có ô chọn loại xe / nút Ước tính, không gọi danh sách loại xe", async () => {
    const { get } = await open(ESTIMATE_PERMISSION_SETS.readOnly, {
      [CURRENT]: () => apiEstimate(),
    });
    expect(await screen.findByTestId("viewer")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Ước tính(?: lại)?$/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Loại xe được dùng")).not.toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === TYPES)).toBe(false);
  });

  it("chỉ CREATE → không gọi GET hiện hành (thiếu READ), vẫn tính được", async () => {
    const { get } = await open(ESTIMATE_PERMISSION_SETS.createOnly, {
      [TYPES]: () => apiVehicleTypePage,
    });
    expect(await screen.findByRole("button", { name: "Ước tính" })).toBeEnabled();
    expect(get.mock.calls.some(([url]) => url === CURRENT)).toBe(false);
  });
});

describe("LoadEstimateDrawer — nội dung", () => {
  it("luôn ghi 'Ước tính — chỉ để tham khảo' (LP2-1) và tải ước tính hiện hành bằng GET trước", async () => {
    const { get, drawer } = await open(ESTIMATE_PERMISSION_SETS.full, {
      [CURRENT]: () => apiEstimate(),
      [TYPES]: () => apiVehicleTypePage,
    });
    expect(within(drawer).getAllByText("Ước tính — chỉ để tham khảo").length).toBeGreaterThan(0);
    expect(await screen.findByTestId("viewer")).toHaveAttribute("data-code", "40HC");
    expect(get).toHaveBeenCalledWith(CURRENT, {
      params: { sourceType: "ORDER", sourceId: ORDER_ID },
      signal: expect.anything(),
    });
  });

  it("số liệu, bảng dòng (quy tắc, đơn vị, thùng lẻ, kích thước, kg), thùng chưa xếp kèm lý do và cảnh báo bằng tiếng Việt", async () => {
    await open(ESTIMATE_PERMISSION_SETS.full, {
      [CURRENT]: () => apiEstimate(),
      [TYPES]: () => apiVehicleTypePage,
    });
    // dải số liệu
    expect(await screen.findByText("Lấp đầy thể tích")).toBeInTheDocument();
    expect(screen.getByText("Số xe")).toBeInTheDocument();
    // bảng dòng
    const lines = screen.getByRole("table", { name: "Thùng hàng theo dòng đơn" });
    const cups = within(lines).getByRole("row", { name: /LP-A/ });
    expect(within(cups).getByText("Đơn vị giao mặc định")).toBeInTheDocument();
    expect(within(cups).getByText("CTN (×4)")).toBeInTheDocument();
    expect(within(cups).getByText(/2 đơn vị · 4,75 kg/)).toBeInTheDocument();
    expect(within(cups).getByText("60×40×40")).toBeInTheDocument();
    expect(within(lines).getByText("bộ 2 thùng")).toBeInTheDocument();
    // kiện chưa xếp
    const unplaced = screen.getByRole("table", { name: "Thùng chưa xếp được" });
    expect(within(unplaced).getByText("Hết chỗ trong các xe")).toBeInTheDocument();
    expect(within(unplaced).getByText("Quá lớn so với lòng xe hoặc cửa xe")).toBeInTheDocument();
    // cảnh báo dịch theo mã, không lộ câu tiếng Anh của BE
    const warnings = screen.getByRole("region", { name: "Cảnh báo" });
    expect(within(warnings).getByText(/Đơn vị giao mặc định thiếu kích thước/)).toBeInTheDocument();
    expect(within(warnings).queryByText(/lacks a weight/)).not.toBeInTheDocument();
  });

  it("ước tính hoàn chỉnh → không có banner thiếu dữ liệu", async () => {
    await open(ESTIMATE_PERMISSION_SETS.full, {
      [CURRENT]: () => apiEstimate(),
      [TYPES]: () => apiVehicleTypePage,
    });
    await screen.findByTestId("viewer");
    expect(screen.queryByText(/một số dòng thiếu kích thước/)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("incomplete → banner liệt kê dòng thiếu, trường còn trống và link sang hồ sơ hàng tồn (có quyền xem trang đó)", async () => {
    await open([...ESTIMATE_PERMISSION_SETS.full, INVENTORY_ITEM_PERMISSIONS.viewPage], {
      [CURRENT]: () => apiIncompleteEstimate(),
      [TYPES]: () => apiVehicleTypePage,
    });
    const banner = await screen.findByRole("alert");
    expect(
      within(banner).getByText(/một số dòng thiếu kích thước hoặc khối lượng/),
    ).toBeInTheDocument();
    expect(within(banner).getByText("SD-F")).toBeInTheDocument();
    expect(within(banner).getByText(/Thiếu: chiều dài, khối lượng/)).toBeInTheDocument();
    expect(within(banner).getByRole("link", { name: "Mở hồ sơ hàng tồn SD-F" })).toHaveAttribute(
      "href",
      "/admin/inventory/item-SD-F",
    );
  });

  it("incomplete mà thiếu quyền mở hồ sơ hàng tồn → báo chứ không đưa tới trang 403", async () => {
    await open(ESTIMATE_PERMISSION_SETS.full, {
      [CURRENT]: () => apiIncompleteEstimate(),
      [TYPES]: () => apiVehicleTypePage,
    });
    const banner = await screen.findByRole("alert");
    expect(within(banner).queryByRole("link")).not.toBeInTheDocument();
    expect(within(banner).getByText("Không có quyền mở hồ sơ hàng tồn")).toBeInTheDocument();
  });

  it("hết thời gian tính → 'Dừng do hết thời gian tính' + lý do thùng + cảnh báo bộ; chuyển xe bằng nút", async () => {
    const { user } = await open(ESTIMATE_PERMISSION_SETS.full, {
      [CURRENT]: () => apiTwoVehicleEstimate(),
      [TYPES]: () => apiVehicleTypePage,
    });
    // MỘT dòng xám (không còn hộp xanh hai câu) + lý do của kiện chưa xếp
    expect(
      await screen.findByText("Dừng do hết thời gian tính; chạy lại có thể khác."),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Dừng do hết thời gian tính")).toHaveLength(1);
    expect(screen.queryByText(/phương án tốt nhất tìm được/)).not.toBeInTheDocument();
    expect(screen.getByText(/thùng thừa/)).toBeInTheDocument();

    expect(screen.getByTestId("viewer")).toHaveAttribute("data-seq", "1");
    await user.click(screen.getByRole("button", { name: "Xe #2 · PICKUP-1T" }));
    expect(screen.getByTestId("viewer")).toHaveAttribute("data-seq", "2");
    expect(screen.getByRole("button", { name: "Xe #2 · PICKUP-1T" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("đơn chưa có ước tính (404 NOT_FOUND không phải lỗi) → gợi ý bấm Ước tính", async () => {
    await open(ESTIMATE_PERMISSION_SETS.full, {
      [CURRENT]: notFound,
      [TYPES]: () => apiVehicleTypePage,
    });
    expect(await screen.findByText(/chưa có ước tính/)).toBeInTheDocument();
    expect(screen.queryByText(/Không tải được ước tính hiện có/)).not.toBeInTheDocument();
  });
});

describe("LoadEstimateDrawer — tính ước tính (POST)", () => {
  it("chọn loại xe + 'Ít xe nhất' → POST đúng body, kết quả mới thay bản hiện hành", async () => {
    const { user } = await open(ESTIMATE_PERMISSION_SETS.full, {
      [CURRENT]: notFound,
      [TYPES]: () => apiVehicleTypePage,
    });
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiTwoVehicleEstimate() });

    // Container gom sau "Xem thêm n loại" (như màn Lập kế hoạch xếp xe); gợi ý còn "Không chọn = tất cả"
    expect(screen.getByText("Không chọn = tất cả.")).toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: /Container 40' High Cube/ }),
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Xem thêm 1 loại" }));
    await user.click(await screen.findByRole("checkbox", { name: /Container 40' High Cube/ }));
    // Cách chọn xe: một hàng nút + MỘT dòng giải thích của chế độ đang chọn
    expect(screen.getByText("Dùng cùng một loại xe cho cả đơn.")).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Ít xe nhất/ }));
    expect(screen.getByText("Trộn nhiều loại xe để dùng ít xe nhất.")).toBeInTheDocument();
    expect(screen.queryByText("Dùng cùng một loại xe cho cả đơn.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ước tính" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/fulfillment/load-estimates", {
        sources: [{ type: "ORDER", id: ORDER_ID }],
        vehicleTypeIds: ["vt-40hc"],
        selectionMode: "FEWEST_VEHICLES",
      }),
    );
    expect(await screen.findByRole("button", { name: "Xe #2 · PICKUP-1T" })).toBeInTheDocument();
    // đã có kết quả → nút đổi thành "Ước tính lại"
    expect(screen.getByRole("button", { name: "Ước tính lại" })).toBeInTheDocument();
  });

  it("RTM-LPGROUP: 'Ưu tiên + hàng chèn' hiện một ô 'Hàng chèn' cho mỗi dòng đơn, mặc định không tick; dòng tick được gửi", async () => {
    const lines = [
      { lineId: "LINE-A", sku: "CUP-A", quantity: 100 },
      { lineId: "LINE-B", sku: "CUP-B", quantity: 40 },
    ];
    const { user } = await open(
      ESTIMATE_PERMISSION_SETS.full,
      { [CURRENT]: notFound, [TYPES]: () => apiVehicleTypePage },
      { lines },
    );
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiEstimate() });

    expect(screen.queryByRole("checkbox", { name: "Hàng chèn: CUP-A" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("radio", { name: /Ưu tiên \+ hàng chèn/ }));
    const lineA = await screen.findByRole("checkbox", { name: "Hàng chèn: CUP-A" });
    const lineB = screen.getByRole("checkbox", { name: "Hàng chèn: CUP-B" });
    expect(lineA).not.toBeChecked();
    expect(lineB).not.toBeChecked();
    expect(screen.getByText("CUP-B · 40 cái")).toBeInTheDocument();
    await user.click(lineB);
    await user.click(screen.getByRole("button", { name: "Ước tính" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/fulfillment/load-estimates", {
        sources: [{ type: "ORDER", id: ORDER_ID }],
        vehicleTypeIds: [],
        selectionMode: "PRIORITY_FILL",
        fillOrderLineIds: ["LINE-B"],
      }),
    );
  });

  it("chế độ khác không gửi hàng chèn, kể cả khi đã tick dưới 'Ưu tiên + hàng chèn'", async () => {
    const { user } = await open(
      ESTIMATE_PERMISSION_SETS.full,
      { [CURRENT]: notFound, [TYPES]: () => apiVehicleTypePage },
      { lines: [{ lineId: "LINE-A", sku: "CUP-A", quantity: 100 }] },
    );
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiEstimate() });
    await user.click(await screen.findByRole("radio", { name: /Ưu tiên \+ hàng chèn/ }));
    await user.click(await screen.findByRole("checkbox", { name: "Hàng chèn: CUP-A" }));
    await user.click(screen.getByRole("radio", { name: /Một loại xe/ }));
    await user.click(screen.getByRole("button", { name: "Ước tính" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/fulfillment/load-estimates", {
        sources: [{ type: "ORDER", id: ORDER_ID }],
        vehicleTypeIds: [],
        selectionMode: "SINGLE_TYPE",
      }),
    );
  });

  it("mặc định: không chọn loại xe (= mọi loại đang dùng), 'Một loại xe'", async () => {
    const { user } = await open(ESTIMATE_PERMISSION_SETS.full, {
      [CURRENT]: notFound,
      [TYPES]: () => apiVehicleTypePage,
    });
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiEstimate() });
    await user.click(await screen.findByRole("button", { name: "Ước tính" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/fulfillment/load-estimates",
        expect.objectContaining({ vehicleTypeIds: [], selectionMode: "SINGLE_TYPE" }),
      ),
    );
  });

  it("đơn CONFIRMED (từ hộp thoại release): chưa chọn kho → khoá nút; có kho → gửi warehouseId", async () => {
    const routes = { [CURRENT]: notFound, [TYPES]: () => apiVehicleTypePage };
    const first = await open(ESTIMATE_PERMISSION_SETS.full, routes, { released: false });
    expect(await screen.findByRole("button", { name: "Ước tính" })).toBeDisabled();
    expect(screen.getByText("Chọn kho xuất cho đơn trước khi ước tính.")).toBeInTheDocument();
    await first.user.keyboard("{Escape}");
  });

  it("đơn CONFIRMED có kho → POST kèm warehouseId", async () => {
    const { user } = await open(
      ESTIMATE_PERMISSION_SETS.full,
      { [CURRENT]: notFound, [TYPES]: () => apiVehicleTypePage },
      { released: false, warehouseId: WAREHOUSE_ID },
    );
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiEstimate() });
    await user.click(await screen.findByRole("button", { name: "Ước tính" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/fulfillment/load-estimates",
        expect.objectContaining({ warehouseId: WAREHOUSE_ID }),
      ),
    );
  });

  it.each([
    [422, "LOAD_ESTIMATE_PACKAGING_MISSING", /Không dòng nào có đủ kích thước/],
    [422, "LOAD_ESTIMATE_TOO_MANY_CARTONS", /quá nhiều thùng/],
    [409, "LOAD_ESTIMATE_SOURCE_NOT_ELIGIBLE", /không ước tính được ở trạng thái hiện tại/],
    [409, "LOAD_ESTIMATE_WAREHOUSE_NOT_CHOSEN", /Đơn chưa có kho xuất: chọn kho xuất cho đơn/],
    [409, "VEHICLE_TYPE_INACTIVE", /loại xe đã ngừng dùng/],
  ] as const)(
    "%s %s → câu tiếng Việt trong ngăn kéo, không lộ message tiếng Anh",
    async (status, code, pattern) => {
      const { user } = await open(ESTIMATE_PERMISSION_SETS.full, {
        [CURRENT]: notFound,
        [TYPES]: () => apiVehicleTypePage,
      });
      vi.spyOn(api, "post").mockRejectedValue(new ApiError(status, code, "English server message"));
      await user.click(await screen.findByRole("button", { name: "Ước tính" }));
      const alert = await screen.findByText(pattern);
      expect(alert).toBeInTheDocument();
      expect(screen.queryByText("English server message")).not.toBeInTheDocument();
    },
  );

  it("422 PACKAGING_MISSING → liệt kê mặt hàng cần bổ sung (id từ inventoryItems[<id>]) kèm link hồ sơ hàng tồn", async () => {
    const { user } = await open(
      [...ESTIMATE_PERMISSION_SETS.full, INVENTORY_ITEM_PERMISSIONS.viewPage],
      { [CURRENT]: notFound, [TYPES]: () => apiVehicleTypePage },
    );
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(422, "LOAD_ESTIMATE_PACKAGING_MISSING", "x", {
        "inventoryItems[11111111-2222-3333-4444-555555555555]": "lengthCm is empty",
      }),
    );
    await user.click(await screen.findByRole("button", { name: "Ước tính" }));
    const link = await screen.findByRole("link", { name: "Mở hồ sơ hàng tồn 11111111" });
    expect(link).toHaveAttribute("href", "/admin/inventory/11111111-2222-3333-4444-555555555555");
  });

  it("danh sách loại xe lỗi → báo và cho thử lại; ước tính hiện hành lỗi (không phải 404) → báo và cho thử lại", async () => {
    let typeCalls = 0;
    await open(ESTIMATE_PERMISSION_SETS.full, {
      [CURRENT]: () => {
        throw new ApiError(500, "HTTP_500", "x");
      },
      [TYPES]: () => {
        typeCalls += 1;
        throw new ApiError(403, "FORBIDDEN", "x");
      },
    });
    expect(await screen.findByText(/Không tải được danh sách loại xe/)).toBeInTheDocument();
    expect(await screen.findByText(/Không tải được ước tính hiện có/)).toBeInTheDocument();
    expect(typeCalls).toBeGreaterThan(0);
  });
});

describe("LoadEstimateDrawer — ước tính theo đợt giao (HOP-DONG-API-2 §C4 LE1/LE2, E-BO10)", () => {
  const BATCHES = `/orders/${ORDER_ID}/delivery-batches`;
  const ORDER_STATE = "/fulfillment/load-estimates/order-state";
  const WITH_BATCHES = [...ESTIMATE_PERMISSION_SETS.full, ORDER_DELIVERY_BATCH_PERMISSIONS.read];
  const schedule = () => ({
    orderId: ORDER_ID,
    batches: [
      { batchId: "b-3", seq: 3, state: "IN_DELIVERY" },
      { batchId: "b-1", seq: 1, state: "READY" },
      { batchId: "b-2", seq: 2, state: "AWAITING_STOCK" },
      { batchId: "b-4", seq: 4, state: "CLOSED" },
    ],
  });
  /** GET ước tính hiện hành: cả đơn có, đợt chưa có (404). */
  const currentByScope = (params: unknown) => {
    const { deliveryBatchId } = params as { deliveryBatchId?: string };
    if (deliveryBatchId) throw new ApiError(404, "LOAD_ESTIMATE_NOT_FOUND", "x");
    return apiEstimate();
  };

  it("'Cả đơn' chọn sẵn; đợt Chờ hàng / Sẵn sàng chọn được, đợt đã bàn giao / đã đóng bị khoá kèm lý do", async () => {
    await open(WITH_BATCHES, {
      [CURRENT]: currentByScope,
      [TYPES]: () => apiVehicleTypePage,
      [BATCHES]: schedule,
    });
    const scope = await screen.findByRole("group", { name: "Ước tính cho" });
    expect(within(scope).getByRole("radio", { name: "Cả đơn" })).toBeChecked();
    expect(within(scope).getByRole("radio", { name: "Đợt 1" })).toBeEnabled();
    expect(within(scope).getByRole("radio", { name: "Đợt 2" })).toBeEnabled();
    const inDelivery = within(scope).getByRole("radio", { name: "Đợt 3" });
    expect(inDelivery).toBeDisabled();
    expect(inDelivery).toHaveAccessibleDescription(/đang giao, đã bàn giao thùng/);
    const closed = within(scope).getByRole("radio", { name: "Đợt 4" });
    expect(closed).toBeDisabled();
    expect(closed).toHaveAccessibleDescription(/đợt đã đóng.*chưa bàn giao thùng nào và chưa đóng/);
    // thứ tự theo số đợt
    const labels = within(scope)
      .getAllByRole("radio")
      .map((radio) => radio.closest("label")?.textContent);
    expect(labels).toEqual(["Cả đơn", "Đợt 1", "Đợt 2", "Đợt 3", "Đợt 4"]);
  });

  it("chọn 'Đợt 1' → GET ước tính của đợt (deliveryBatchId), POST gửi deliveryBatchId trong nguồn", async () => {
    const { get, user } = await open(WITH_BATCHES, {
      [CURRENT]: currentByScope,
      [TYPES]: () => apiVehicleTypePage,
      [BATCHES]: schedule,
    });
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: { ...apiEstimate(), deliveryBatchId: "b-1", deliveryBatchSeq: 1 },
    });
    await user.click(await screen.findByRole("radio", { name: "Đợt 1" }));
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(CURRENT, {
        params: { sourceType: "ORDER", sourceId: ORDER_ID, deliveryBatchId: "b-1" },
        signal: expect.anything(),
      }),
    );
    // đợt chưa có ước tính → không hiện ước tính của cả đơn
    expect(await screen.findByText(/chưa có ước tính/)).toBeInTheDocument();
    expect(screen.queryByTestId("viewer")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ước tính" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/fulfillment/load-estimates",
        expect.objectContaining({
          sources: [{ type: "ORDER", id: ORDER_ID, deliveryBatchId: "b-1" }],
        }),
      ),
    );
    expect(await screen.findByText("Ước tính của đợt 1")).toBeInTheDocument();
  });

  it("'Cả đơn' → không gửi deliveryBatchId (như trước)", async () => {
    const { user } = await open(WITH_BATCHES, {
      [CURRENT]: currentByScope,
      [TYPES]: () => apiVehicleTypePage,
      [BATCHES]: schedule,
    });
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiEstimate() });
    await screen.findByRole("group", { name: "Ước tính cho" });
    await user.click(screen.getByRole("button", { name: /^Ước tính(?: lại)?$/ }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/fulfillment/load-estimates",
        expect.objectContaining({ sources: [{ type: "ORDER", id: ORDER_ID }] }),
      ),
    );
  });

  it("không có mã đọc lịch giao → không gọi lịch giao, không có ô chọn (chỉ cả đơn)", async () => {
    const { get } = await open(ESTIMATE_PERMISSION_SETS.full, {
      [CURRENT]: () => apiEstimate(),
      [TYPES]: () => apiVehicleTypePage,
      [BATCHES]: schedule,
    });
    expect(await screen.findByTestId("viewer")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Ước tính cho" })).not.toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === BATCHES)).toBe(false);
  });

  it("409 LOAD_ESTIMATE_BATCH_NOT_ELIGIBLE (đợt vừa bàn giao) → câu tiếng Việt", async () => {
    const { user } = await open(WITH_BATCHES, {
      [CURRENT]: currentByScope,
      [TYPES]: () => apiVehicleTypePage,
      [BATCHES]: schedule,
    });
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "LOAD_ESTIMATE_BATCH_NOT_ELIGIBLE", "English server message"),
    );
    await user.click(await screen.findByRole("radio", { name: "Đợt 2" }));
    await user.click(screen.getByRole("button", { name: "Ước tính" }));
    expect(
      await screen.findByText("Chỉ ước tính được đợt giao chưa bàn giao thùng nào và chưa đóng."),
    ).toBeInTheDocument();
  });

  /** W-5 theo phạm vi: `stale` của từng phạm vi (cả đơn = khoá rỗng), như BE trả theo `deliveryBatchId`. */
  const orderStateByScope = (staleByScope: Record<string, string>) => (params: unknown) => {
    const { orderId, deliveryBatchId } = params as { orderId: string; deliveryBatchId?: string };
    const code = staleByScope[deliveryBatchId ?? ""];
    return {
      orderId,
      shippingWarehouseId: "wh-hcm-01",
      stale: code
        ? {
            estimateId: `e-old-${deliveryBatchId ?? "order"}`,
            warehouseId: "wh-old",
            warehouseCode: code,
            createdAt: "2026-11-20T03:00:00Z",
          }
        : null,
    };
  };

  it("W-5 theo đợt: đợt 1 ước tính ở kho cũ (cả đơn chưa từng) → chọn 'Đợt 1' hỏi tình trạng của đợt và nhắc HN01", async () => {
    const { get, user } = await open(WITH_BATCHES, {
      [CURRENT]: notFound,
      [TYPES]: () => apiVehicleTypePage,
      [BATCHES]: schedule,
      [ORDER_STATE]: orderStateByScope({ "b-1": "HN01" }),
    });
    // cả đơn không có ước tính cũ → không nhắc
    await screen.findByRole("group", { name: "Ước tính cho" });
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(ORDER_STATE, {
        params: { orderId: ORDER_ID },
        signal: expect.anything(),
      }),
    );
    expect(screen.queryByText(/HN01/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Đợt 1" }));
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(ORDER_STATE, {
        params: { orderId: ORDER_ID, deliveryBatchId: "b-1" },
        signal: expect.anything(),
      }),
    );
    expect(await screen.findByText(/HN01/)).toBeInTheDocument();
  });

  it("W-5 theo đợt: cả đơn ước tính ở kho cũ, đợt 2 chưa từng → 'Đợt 2' không mượn lời nhắc của cả đơn", async () => {
    const { get, user } = await open(WITH_BATCHES, {
      [CURRENT]: notFound,
      [TYPES]: () => apiVehicleTypePage,
      [BATCHES]: schedule,
      [ORDER_STATE]: orderStateByScope({ "": "HN01" }),
    });
    expect(await screen.findByText(/HN01/)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Đợt 2" }));
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(ORDER_STATE, {
        params: { orderId: ORDER_ID, deliveryBatchId: "b-2" },
        signal: expect.anything(),
      }),
    );
    await waitFor(() => expect(screen.queryByText(/HN01/)).not.toBeInTheDocument());
    expect(screen.getByText(/chưa có ước tính/)).toBeInTheDocument();
  });
});
