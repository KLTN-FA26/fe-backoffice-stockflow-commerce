import { describe, expect, it } from "vitest";

import { ADMIN_ROUTES, WORKSPACE_PATHS } from "@/constants";
import { CYCLE_COUNT_LABELS } from "@/constants/cycle-count";
import { INVENTORY_LABELS, INVENTORY_ROUTES } from "@/constants/inventory";
import { QUARANTINE_LABELS } from "@/constants/quarantine";

import { buildBreadcrumbItems } from "./BackofficeShell";

describe("buildBreadcrumbItems", () => {
  it("cất hàng trong tab theo kho: danh sách, màn cất một thùng (id → LPN, tên trang là link về danh sách)", () => {
    const labelFor = (id: string) => (id === "t-1" ? "LPN-1" : undefined);
    const list = buildBreadcrumbItems(
      ADMIN_ROUTES.warehouseMap.page("BD", WORKSPACE_PATHS.putaway),
    );
    expect(list.map((item) => item.label)).toEqual(["Trang quản trị", "Kho", "BD", "Cất hàng"]);
    expect(list.at(-1)?.href).toBeUndefined();
    const detail = buildBreadcrumbItems(
      ADMIN_ROUTES.warehouseMap.page("BD", WORKSPACE_PATHS.putawayTask("t-1")),
      () => true,
      labelFor,
    );
    expect(detail.map((item) => item.label)).toEqual([
      "Trang quản trị",
      "Kho",
      "BD",
      "Cất hàng",
      "LPN-1",
    ]);
    expect(detail[3]?.href).toBe("/admin/warehouse-map/BD/putaway");
  });

  it("chuyến cất hàng là trang con của Cất hàng: chuyến của tôi, chuyến theo id (id → nhãn)", () => {
    const labels = (path: string, labelFor?: (id: string) => string | undefined) =>
      buildBreadcrumbItems(path, () => true, labelFor).map((item) => item.label);
    const mine = ADMIN_ROUTES.warehouseMap.page("BD", WORKSPACE_PATHS.myTrip);
    expect(labels(mine, (id) => (id === "trip" ? "Chuyến của tôi" : undefined))).toEqual([
      "Trang quản trị",
      "Kho",
      "BD",
      "Cất hàng",
      "Chuyến của tôi",
    ]);
    expect(buildBreadcrumbItems(mine)[3]?.href).toBe("/admin/warehouse-map/BD/putaway");
    expect(
      labels(ADMIN_ROUTES.warehouseMap.page("BD", WORKSPACE_PATHS.trip("x")), (id) =>
        id === "x" ? "Chuyến cất hàng" : undefined,
      ),
    ).toEqual(["Trang quản trị", "Kho", "BD", "Cất hàng", "Chuyến cất hàng"]);
  });

  it('trang của một kho: "Kho / <kho ⇅> / <trang>" theo prefix trên URL', () => {
    const items = buildBreadcrumbItems(ADMIN_ROUTES.warehouseMap.slotting("BD"));
    expect(items.map((item) => item.label)).toEqual([
      "Trang quản trị",
      "Kho",
      "BD",
      "Gợi ý vị trí",
    ]);
    expect(items[1]?.href).toBe(ADMIN_ROUTES.warehouseMap.root);
    // Đoạn kho là nút đổi kho (component), không phải chữ
    expect(items[2]?.render).toBeDefined();
  });

  it("route /admin chưa có mục menu → rơi về trang chủ (Việc của bạn), rồi đoạn cuối URL", () => {
    expect(buildBreadcrumbItems("/admin/not-a-screen")).toEqual([
      { label: "Trang quản trị", href: "/admin" },
      { label: "Việc của bạn", href: "/admin" },
      { label: "not-a-screen" },
    ]);
  });

  it("trang ngoài menu mở bằng địa chỉ: có tên trang, không lặp tên trang chủ", () => {
    const items = buildBreadcrumbItems(
      ADMIN_ROUTES.standardPrices.list,
      undefined,
      undefined,
      false,
      "Việc của bạn",
    );
    expect(items).toEqual([{ label: "Việc của bạn", href: "/admin" }, { label: "Giá chuẩn" }]);
  });

  it("đăng ký route Inventory trong điều hướng back-office", () => {
    expect(buildBreadcrumbItems(INVENTORY_ROUTES.overview)).toEqual([
      { label: "Trang quản trị", href: "/admin" },
      { label: INVENTORY_LABELS.overviewTitle, href: undefined },
    ]);
  });

  it("trang sửa hiện '… / <mã> / Chỉnh sửa', không hiện chữ 'edit'", () => {
    expect(buildBreadcrumbItems("/admin/customers/CUS-001/edit")).toEqual([
      { label: "Trang quản trị", href: "/admin" },
      { label: "Khách hàng", href: "/admin/customers" },
      { label: "CUS-001", href: "/admin/customers/CUS-001" },
      { label: "Chỉnh sửa" },
    ]);
  });

  it("biên bản bàn giao của chuyến hiện '… / <chuyến> / Biên bản bàn giao'", () => {
    expect(buildBreadcrumbItems("/admin/loads/LOAD-2026-0001/manifest").slice(1)).toEqual([
      { label: "Chuyến xe", href: "/admin/loads" },
      { label: "LOAD-2026-0001", href: "/admin/loads/LOAD-2026-0001" },
      { label: "Biên bản bàn giao" },
    ]);
    expect(buildBreadcrumbItems("/admin/products/create").at(-1)).toEqual({
      label: "Tạo sản phẩm",
    });
  });

  it("phiếu xếp hàng của xe hiện '… / <mã kế hoạch> / Phiếu xếp hàng', liên kết về kế hoạch", () => {
    expect(
      buildBreadcrumbItems("/admin/load-plans/plan-1/vehicles/2/print", undefined, (id) =>
        id === "plan-1" ? "LP-20261022-0001" : undefined,
      ).slice(1),
    ).toEqual([
      { label: "Kế hoạch xếp xe", href: "/admin/load-plans" },
      { label: "LP-20261022-0001", href: "/admin/load-plans/plan-1" },
      { label: "Phiếu xếp hàng" },
    ]);
  });

  it("nhập giá vốn là trang của yêu cầu xin giá, dù địa chỉ nằm dưới Giá vốn & khung giá", () => {
    const costs = ADMIN_ROUTES.pricingRequests.costs("pr-1");
    const labelFor = (id: string) => (id === "pr-1" ? "YCG-20261223-0006" : undefined);
    expect(buildBreadcrumbItems(costs, undefined, labelFor).slice(1)).toEqual([
      { label: "Yêu cầu xin giá", href: "/admin/sales/pricing-requests" },
      { label: "YCG-20261223-0006", href: "/admin/sales/pricing-requests/pr-1" },
      { label: "Giá vốn" },
    ]);
    // Bảng giá vốn của một SKU vẫn là trang của Giá vốn & khung giá
    expect(buildBreadcrumbItems(ADMIN_ROUTES.costSheets.detail("SKU-1")).slice(1)).toEqual([
      { label: "Giá vốn & khung giá", href: "/admin/cost-sheets" },
      { label: "SKU-1" },
    ]);
  });

  it("trang chi tiết và trang tạo giữ nguyên như cũ", () => {
    expect(buildBreadcrumbItems("/admin/customers/CUS-001").at(-1)).toEqual({ label: "CUS-001" });
    expect(buildBreadcrumbItems("/admin/customers/create").at(-1)).toEqual({
      label: "Tạo khách hàng",
    });
  });

  it("thiếu quyền vào menu → breadcrumb chỉ hiện chữ, không có link tới trang bị chặn", () => {
    const items = buildBreadcrumbItems("/admin/customers/CUS-001/edit", () => false);
    expect(items.slice(1)).toEqual([
      { label: "Khách hàng", href: undefined },
      { label: "CUS-001", href: undefined },
      { label: "Chỉnh sửa" },
    ]);
  });

  it("có nhãn đăng ký cho id (vd UUID → mã khách hàng) thì hiện nhãn thay vì id", () => {
    const uuid = "d0000001-0000-4000-8000-000000000002";
    const labelFor = (id: string) => (id === uuid ? "CUS-002" : undefined);

    expect(buildBreadcrumbItems(`/admin/customers/${uuid}`, () => true, labelFor).at(-1)).toEqual({
      label: "CUS-002",
    });
    expect(
      buildBreadcrumbItems(`/admin/customers/${uuid}/edit`, () => true, labelFor).slice(2),
    ).toEqual([{ label: "CUS-002", href: `/admin/customers/${uuid}` }, { label: "Chỉnh sửa" }]);
  });

  it("điều chỉnh tồn: danh sách, trang tạo và chi tiết đều nằm dưới menu Điều chỉnh tồn", () => {
    const root = { label: "Trang quản trị", href: "/admin" };
    const parent = { label: "Điều chỉnh tồn", href: INVENTORY_ROUTES.adjustments };
    expect(buildBreadcrumbItems(INVENTORY_ROUTES.adjustments)).toEqual([
      root,
      { label: "Điều chỉnh tồn", href: undefined },
    ]);
    expect(buildBreadcrumbItems(INVENTORY_ROUTES.createAdjustment)).toEqual([
      root,
      parent,
      { label: INVENTORY_LABELS.createAdjustment },
    ]);
    const id = "d0000001-0000-4000-8000-000000000009";
    // Trang chưa gắn nhãn: UUID trên URL không lên UI (backoffice-erp-ui B17b) — chữ chung "Chi tiết"
    expect(buildBreadcrumbItems(INVENTORY_ROUTES.adjustment(id))).toEqual([
      root,
      parent,
      { label: "Chi tiết" },
    ]);
  });

  it("kiểm kê trong tab theo kho: danh sách và chi tiết phiếu nằm dưới trang Kiểm kê của kho", () => {
    const labels = (path: string) => buildBreadcrumbItems(path).map((item) => item.label);
    expect(labels(ADMIN_ROUTES.warehouseMap.page("HCM", WORKSPACE_PATHS.cycleCounts))).toEqual([
      "Trang quản trị",
      "Kho",
      "HCM",
      CYCLE_COUNT_LABELS.title,
    ]);
    const id = "d0000001-0000-4000-8000-00000000000a";
    const detail = buildBreadcrumbItems(
      ADMIN_ROUTES.warehouseMap.page("HCM", WORKSPACE_PATHS.cycleCount(id)),
    );
    expect(detail.map((item) => item.label)).toEqual([
      "Trang quản trị",
      "Kho",
      "HCM",
      CYCLE_COUNT_LABELS.title,
      id,
    ]);
    expect(detail[3]?.href).toBe("/admin/warehouse-map/HCM/cycle-counts");
  });

  it("cách ly thùng có breadcrumb riêng, không lẫn với Điều chỉnh tồn", () => {
    expect(buildBreadcrumbItems(INVENTORY_ROUTES.quarantine)).toEqual([
      { label: "Trang quản trị", href: "/admin" },
      { label: QUARANTINE_LABELS.title, href: undefined },
    ]);
  });

  it("trang quy cách: mã sản phẩm là link về sản phẩm, rồi SKU của quy cách", () => {
    const labels: Record<string, string> = { "p-1": "LYG12-UI2", "v-1": "LYG12-UI2-12OZ" };
    expect(
      buildBreadcrumbItems(
        ADMIN_ROUTES.products.variant("p-1", "v-1"),
        () => true,
        (id) => labels[id],
      ),
    ).toEqual([
      { label: "Trang quản trị", href: "/admin" },
      { label: "Sản phẩm & SKU", href: ADMIN_ROUTES.products.list },
      { label: "LYG12-UI2", href: ADMIN_ROUTES.products.detail("p-1") },
      { label: "LYG12-UI2-12OZ", href: undefined },
    ]);
  });

  it("cấu hình in của một quy cách: mã sản phẩm và SKU là link về trang của chúng, rồi tên trang", () => {
    const labels: Record<string, string> = { "p-1": "LYG12-UI2", "v-1": "LYG12-UI2-12OZ" };
    expect(
      buildBreadcrumbItems(
        ADMIN_ROUTES.products.printConfig("p-1", "v-1"),
        () => true,
        (id) => labels[id],
      ),
    ).toEqual([
      { label: "Trang quản trị", href: "/admin" },
      { label: "Sản phẩm & SKU", href: ADMIN_ROUTES.products.list },
      { label: "LYG12-UI2", href: ADMIN_ROUTES.products.detail("p-1") },
      { label: "LYG12-UI2-12OZ", href: ADMIN_ROUTES.products.variant("p-1", "v-1") },
      { label: "Cấu hình in" },
    ]);
  });

  it("lịch sử biến động có breadcrumb riêng, không lẫn với Di chuyển nội bộ", () => {
    expect(buildBreadcrumbItems(INVENTORY_ROUTES.movements)).toEqual([
      { label: "Trang quản trị", href: "/admin" },
      { label: "Lịch sử biến động", href: undefined },
    ]);
    expect(
      buildBreadcrumbItems(ADMIN_ROUTES.warehouseMap.page("HCM", WORKSPACE_PATHS.moves)).at(-1)
        ?.label,
    ).toBe("Di chuyển nội bộ");
  });

  it("đoạn URL là mã người đọc được (không phải UUID) vẫn hiện nguyên — chỉ UUID mới thành 'Chi tiết'", () => {
    const labels = (path: string) => buildBreadcrumbItems(path).map((item) => item.label);
    expect(labels(INVENTORY_ROUTES.adjustment("ADJ-2026-0001")).at(-1)).toBe("ADJ-2026-0001");
    expect(labels(INVENTORY_ROUTES.adjustment("2b7923f8-d631-6342-dead-7f4a5f3a0bcb")).at(-1)).toBe(
      "Chi tiết",
    );
  });
});
