/**
 * Ba danh sách cấu hình in theo mẫu trang Sản phẩm (backoffice-erp-ui mục 2–5, data-table-mode-a §4): ô tìm chính, bảng
 * "Bộ lọc", ẩn hiện cột, viên lọc đang bật. Cách in / loại tải cả danh sách → lọc ở FE, không gọi lại API; lịch sử phân
 * trang ở BE → mọi lọc là tham số BE, kể cả quy cách chọn theo SKU.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { materialLabels } from "@/lib/references/print-materials";
import { mockApi, renderScreen } from "@/test/api-screen";

import { PrintHistoryPage, PrintMethodList, ProductTypesPage } from "..";
import { colourLimits, matchesMethod, matchesType, typeFacetOptions } from "../list-filters";
import { printMethodDtoSchema, printProductTypeDtoSchema } from "../schemas";
import { PRINT_MATERIALS } from "./print-material-fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const SCREEN = {
  id: "m-screen",
  code: "SCREEN",
  name: "In lụa",
  status: "ACTIVE",
  version: 3,
  inkMode: "SPOT",
  maxColours: 3,
  whiteInk: true,
  whiteCounts: true,
  whiteUnderbase: true,
  toneMode: "SOLID",
  minLineMm: 0.35,
  minTextPt: 8,
  specialInks: false,
  overLimitPolicy: "BLOCK",
  taperedCupArtwork: "RECT_MEDIAN",
  sortOrder: 10,
  minOrderQuantity: 1000,
  leadTimeDays: 5,
  cells: [],
};
const FLEXO = {
  ...SCREEN,
  id: "m-flexo",
  code: "FLEXO",
  name: "In flexo",
  status: "INACTIVE",
  inkMode: "PROCESS_SPOT",
  maxColours: 6,
  overLimitPolicy: "REVIEW",
};
const CUP = {
  id: "t-cup",
  code: "CUP_PAPER_WHITE",
  shape: "CUP",
  name: "Ly giấy trắng",
  sortOrder: 10,
  materials: ["paper-white"],
  status: "ACTIVE",
  version: 2,
  variantCount: 1,
};
const BAG = {
  ...CUP,
  id: "t-bag",
  code: "BAG_KRAFT",
  shape: "BAG",
  name: "Túi giấy",
  materials: ["kraft-brown"],
};

const BOX = {
  ...CUP,
  id: "t-box",
  code: "BOX_KRAFT_WHITE",
  shape: "BOX",
  name: "Hộp giấy trắng",
  materials: ["kraft-white"],
};

const NO_FILTER = {
  q: "",
  code: "",
  name: "",
  order: "",
  status: null,
  ink: null,
  policy: null,
  colours: null,
};
const NO_TYPE_FILTER = { q: "", code: "", name: "", status: null, shape: null, material: null };

describe("list-filters", () => {
  const screenMethod = printMethodDtoSchema.parse(SCREEN);
  const flexo = printMethodDtoSchema.parse(FLEXO);
  const cup = printProductTypeDtoSchema.parse(CUP);
  const bag = printProductTypeDtoSchema.parse(BAG);

  it("cách in: ô tìm khớp mã hoặc tên, bỏ dấu; các lọc khác cùng phải khớp", () => {
    expect(matchesMethod(screenMethod, { ...NO_FILTER, q: "lua" })).toBe(true);
    expect(matchesMethod(flexo, { ...NO_FILTER, q: "lua" })).toBe(false);
    expect(matchesMethod(flexo, { ...NO_FILTER, q: "FLEX", policy: "BLOCK" })).toBe(false);
    expect(matchesMethod(flexo, { ...NO_FILTER, ink: "PROCESS_SPOT", colours: "6" })).toBe(true);
    expect(matchesMethod(screenMethod, { ...NO_FILTER, order: "1.000" })).toBe(true);
    expect(colourLimits([flexo, screenMethod, flexo])).toEqual([3, 6]);
  });

  it("loại: ô tìm khớp mã, tên hoặc chất liệu (chữ lẫn mã); lựa chọn chỉ từ dữ liệu", () => {
    expect(matchesType(bag, { ...NO_TYPE_FILTER, q: "kraft" })).toBe(true);
    expect(matchesType(cup, { ...NO_TYPE_FILTER, q: "giấy trắng" })).toBe(true);
    expect(matchesType(cup, { ...NO_TYPE_FILTER, material: "kraft-brown" })).toBe(false);
    expect(typeFacetOptions([cup, bag]).shapes.map((o) => o.value)).toEqual(["CUP", "BAG"]);
  });

  it("túi và hộp cùng mã kraft-white: hai lựa chọn, mỗi cái tên của mình và chỉ ra loại của mình", () => {
    const whiteBag = printProductTypeDtoSchema.parse({ ...BAG, materials: ["kraft-white"] });
    const box = printProductTypeDtoSchema.parse(BOX);
    const names = materialLabels(PRINT_MATERIALS);
    const options = typeFacetOptions([whiteBag, box], names);
    expect(options.shapes).toEqual([
      { value: "BAG", label: "Túi" },
      { value: "BOX", label: "Hộp" },
    ]);
    expect(options.materials.map((o) => o.label)).toEqual(["Kraft trắng", "Bìa kraft trắng"]);

    const typesOf = (material: string) =>
      [whiteBag, box]
        .filter((row) => matchesType(row, { ...NO_TYPE_FILTER, material }, names))
        .map((row) => row.shape);
    expect(options.materials.map((o) => typesOf(o.value))).toEqual([["BAG"], ["BOX"]]);
    // đường dẫn lưu từ trước chỉ có mã: vẫn lọc được, ra cả hai
    expect(typesOf("kraft-white")).toEqual(["BAG", "BOX"]);
    expect(typesOf("pp")).toEqual([]);
    expect(matchesType(box, { ...NO_TYPE_FILTER, q: "bìa" }, names)).toBe(true);
    expect(matchesType(whiteBag, { ...NO_TYPE_FILTER, q: "bìa" }, names)).toBe(false);
  });
});

describe("Danh sách cách in", () => {
  it("ô tìm chính thu hẹp dòng, hiện viên 'Tìm kiếm chính', không gọi lại API; Bộ lọc theo kiểu mực", async () => {
    const user = userEvent.setup();
    const api = mockApi("SALES_MANAGER", { get: { "/print-methods": () => [SCREEN, FLEXO] } });
    renderScreen(<PrintMethodList />, "SALES_MANAGER");
    await screen.findByRole("link", { name: "SCREEN" });

    await user.type(screen.getByPlaceholderText("Tìm theo mã hoặc tên"), "flexo");
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "SCREEN" })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: "FLEXO" })).toBeInTheDocument();
    expect(screen.getByText("Tìm kiếm chính")).toBeInTheDocument();
    const listCalls = api.get.mock.calls.filter(([url]) => url === "/print-methods");
    expect(listCalls).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Đặt lại" }));
    await screen.findByRole("link", { name: "SCREEN" });
    await user.click(screen.getByRole("button", { name: "Bộ lọc" }));
    await user.click(within(screen.getByRole("region", { name: "Kiểu mực" })).getByText("Mực pha"));
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "FLEXO" })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: "SCREEN" })).toBeInTheDocument();
  });

  it("ẩn cột 'Kiểu mực': header biến mất, viên 'Cột hiển thị 6/7'; cột mã khoá không tắt được", async () => {
    const user = userEvent.setup();
    mockApi("SALES_MANAGER", { get: { "/print-methods": () => [SCREEN] } });
    renderScreen(<PrintMethodList />, "SALES_MANAGER");
    await screen.findByRole("columnheader", { name: /Kiểu mực/ });
    await user.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    await user.click(await screen.findByRole("option", { name: /Kiểu mực/ }));
    await waitFor(() =>
      expect(screen.queryByRole("columnheader", { name: /Kiểu mực/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByText("6/7")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Mã/ })).toBeInTheDocument();
  });
});

describe("Danh sách loại sản phẩm in", () => {
  it("tìm theo chất liệu bằng chữ; không khớp → 'Không có loại nào khớp bộ lọc.' và nút Bỏ bộ lọc", async () => {
    const user = userEvent.setup();
    mockApi("PRODUCTION_COORDINATOR", { get: { "/print-product-types": () => [CUP, BAG] } });
    renderScreen(<ProductTypesPage />, "PRODUCTION_COORDINATOR");
    await screen.findByText("Ly giấy trắng");
    const search = screen.getByPlaceholderText("Tìm theo mã, tên hoặc chất liệu");
    await user.type(search, "kraft");
    await waitFor(() => expect(screen.queryByText("Ly giấy trắng")).not.toBeInTheDocument());
    expect(screen.getByText("Túi giấy")).toBeInTheDocument();
    await user.type(search, " xyz");
    await screen.findByText("Không có loại nào khớp bộ lọc");
    await user.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    await screen.findByText("Ly giấy trắng");
  });
});

const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

describe("Lịch sử quy tắc in", () => {
  function open(search = "") {
    const changes = vi.fn((_params: unknown) => page([]));
    mockApi("PRODUCTION_COORDINATOR", {
      get: {
        "/print-methods/changes": changes,
        "/print-methods": () => [SCREEN],
        "/print-product-types": () => [CUP],
        "/variants/v-12oz": () => ({ variantId: "v-12oz", sku: "LY-12OZ", name: "12oz" }),
      },
    });
    renderScreen(<PrintHistoryPage />, "PRODUCTION_COORDINATOR", search);
    return changes;
  }

  it("đổi tên; Bộ lọc gửi tham số BE (cấp), không có cột Quy cách", async () => {
    const user = userEvent.setup();
    const changes = open();
    expect(await screen.findByRole("heading", { name: "Lịch sử quy tắc in" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bộ lọc" }));
    expect(screen.queryByRole("region", { name: "Quy cách" })).not.toBeInTheDocument();
    await user.click(within(screen.getByRole("region", { name: "Cấp" })).getByText("Ô ma trận"));
    await waitFor(() => expect(changes.mock.lastCall?.[0]).toMatchObject({ tier: "MATRIX_CELL" }));
    // Không lọc quy cách → không có viên "Quy cách".
    expect(screen.queryByText("Quy cách")).not.toBeInTheDocument();
  });

  it("mở từ link ?variant=: viên 'Quy cách LY-12OZ' (SKU tra theo id), X bỏ lọc", async () => {
    const user = userEvent.setup();
    const changes = open("?variant=v-12oz");
    await waitFor(() => expect(changes.mock.lastCall?.[0]).toMatchObject({ variantId: "v-12oz" }));
    expect(await screen.findByText("LY-12OZ")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xoá Quy cách" }));
    await waitFor(() => expect(changes.mock.lastCall?.[0]).not.toHaveProperty("variantId"));
  });
});
