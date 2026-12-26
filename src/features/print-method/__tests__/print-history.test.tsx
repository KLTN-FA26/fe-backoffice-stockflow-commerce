/**
 * Lịch sử cấu hình in (FE-02 §B4, BO-16): trường đổi giữa trước / sau đọc bằng chữ, gom theo lần lưu (`changeSetId`),
 * lọc trên header gửi đúng tham số BE, trống → "Chưa có thay đổi".
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { PrintHistoryPage } from "..";
import {
  changedFields,
  changeSetStarts,
  changeTarget,
  fieldValueText,
  materialNamesOf,
} from "../history-selectors";
import { PRINT_MATERIALS } from "./print-material-fixtures";

import type { PrintRuleChange } from "../history";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const BASE = {
  changeSetId: "set-1",
  printMethodId: "m-screen",
  printMethodCode: "SCREEN",
  printProductTypeId: null,
  printProductTypeCode: null,
  variantId: null,
  variantSku: null,
  printLayout: null,
  reason: "Xưởng nhận thêm màu",
  changedAt: "2026-12-14T03:00:00Z",
  changedById: "u-1",
  changedByName: "Võ Thị Điều Phối",
};
const METHOD_UPDATE: PrintRuleChange = {
  ...BASE,
  id: "c-1",
  tier: "METHOD",
  action: "UPDATE",
  before: {
    code: "SCREEN",
    maxColours: 3,
    overLimitPolicy: "BLOCK",
    whiteInk: true,
    status: "ACTIVE",
  },
  after: {
    code: "SCREEN",
    maxColours: 4,
    overLimitPolicy: "REVIEW",
    whiteInk: true,
    status: "ACTIVE",
  },
};
const CELL_CREATE: PrintRuleChange = {
  ...BASE,
  id: "c-2",
  tier: "MATRIX_CELL",
  action: "CREATE",
  printProductTypeId: "t-cup",
  printProductTypeCode: "CUP_PAPER",
  printLayout: "ONE_SIDE",
  before: null,
  after: { printMethodId: "m-screen", printLayout: "ONE_SIDE", frameWidthMm: 60, seamMode: null },
};
const RULE_DELETE: PrintRuleChange = {
  ...BASE,
  id: "c-3",
  changeSetId: "set-2",
  tier: "VARIANT_RULE",
  action: "DELETE",
  variantId: "v-12oz",
  variantSku: "LY-12OZ",
  printLayout: "ONE_SIDE",
  before: { variantId: "v-12oz", allowed: false, reason: "Khách không in" },
  after: null,
  reason: null,
  changedByName: null,
};

/** Loại in của túi hay hộp nhận thêm `kraft-white`: cùng mã, khác chất liệu. */
const typeUpdate = (id: string, shape: string): PrintRuleChange => ({
  ...BASE,
  id,
  tier: "PRODUCT_TYPE",
  action: "UPDATE",
  printMethodId: null,
  printMethodCode: null,
  printProductTypeId: `t-${id}`,
  printProductTypeCode: `${shape}_WHITE`,
  before: { shape, materials: [] },
  after: { shape, materials: ["kraft-white"] },
});
const BAG_TYPE_UPDATE = typeUpdate("c-4", "BAG");
const BOX_TYPE_UPDATE = typeUpdate("c-5", "BOX");
const BOX_MATERIAL_UPDATE: PrintRuleChange = {
  ...BASE,
  id: "c-6",
  tier: "MATERIAL",
  action: "UPDATE",
  printMethodId: null,
  printMethodCode: null,
  printMaterialId: "m-box-kraft-white",
  printMaterialCode: "kraft-white",
  before: { code: "kraft-white", shape: "BOX", tone: "OTHER" },
  after: { code: "kraft-white", shape: "BOX", tone: "WHITE" },
};

describe("history-selectors", () => {
  it("sửa: chỉ trường đổi, mã → nhãn; trường giữ nguyên bị bỏ", () => {
    expect(changedFields(METHOD_UPDATE)).toEqual([
      { key: "maxColours", label: "Tối đa màu", before: "3", after: "4" },
      { key: "overLimitPolicy", label: "Khi vượt số màu", before: "Chặn", after: "Cần soát" },
    ]);
  });

  it("thêm: mọi trường có giá trị của 'sau', bỏ id và null; xoá: của 'trước'", () => {
    expect(changedFields(CELL_CREATE).map((f) => [f.label, f.before, f.after])).toEqual([
      ["Kiểu vùng in", null, "Một mặt"],
      ["Khung rộng (mm)", null, "60"],
    ]);
    expect(changedFields(RULE_DELETE).map((f) => [f.label, f.before, f.after])).toEqual([
      ["Cho in", "Không", null],
      ["Lý do ngoại lệ", "Khách không in", null],
    ]);
  });

  it("giá trị: boolean, mảng chất liệu, rỗng, trường lạ", () => {
    expect(fieldValueText("whiteInk", true)).toBe("Có");
    // Tên chất liệu là dữ liệu (trang Chất liệu in, 2026-12-20): truyền vào; chưa có thì hiện mã.
    const names = { materials: { kraft: "Giấy kraft", pp: "Nhựa PP" } };
    expect(fieldValueText("materials", ["kraft", "pp"], names)).toBe("Giấy kraft, Nhựa PP");
    expect(fieldValueText("materials", ["kraft", "pp"])).toBe("kraft, pp");
    expect(fieldValueText("tone", "DARK")).toBe("Nền sẫm");
    expect(fieldValueText("customerNote", "")).toBe("—");
    expect(fieldValueText("somethingNew", 7)).toBe("7");
  });

  it("tên chất liệu theo hình dạng của dòng; dòng không có hình dạng thì không đoán", () => {
    expect(materialNamesOf(BAG_TYPE_UPDATE, PRINT_MATERIALS).materials).toMatchObject({
      "kraft-white": "Kraft trắng",
    });
    expect(materialNamesOf(BOX_TYPE_UPDATE, PRINT_MATERIALS).materials).toEqual({
      "kraft-white": "Bìa kraft trắng",
    });
    expect(materialNamesOf(METHOD_UPDATE, PRINT_MATERIALS).materials).toEqual({});
  });

  it("áp cho + dòng mở đầu lần lưu", () => {
    expect(changeTarget(CELL_CREATE)).toBe("SCREEN · CUP_PAPER · Một mặt");
    // hai chất liệu có thể cùng mã: nói kèm hình dạng
    expect(changeTarget(BOX_MATERIAL_UPDATE)).toBe("kraft-white · Hộp");
    expect([...changeSetStarts([METHOD_UPDATE, CELL_CREATE, RULE_DELETE])]).toEqual(["c-1", "c-3"]);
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

function open(changes: (params: unknown) => unknown, search = "") {
  const spy = vi.fn((params: unknown) => changes(params));
  const api = mockApi("PRODUCTION_COORDINATOR", {
    get: {
      "/print-methods/changes": spy,
      "/print-methods": () => [],
      "/print-product-types": () => [],
      "/print-materials": () => PRINT_MATERIALS,
    },
  });
  renderScreen(<PrintHistoryPage />, "PRODUCTION_COORDINATOR", search);
  return { spy, api };
}

describe("Màn lịch sử cấu hình in", () => {
  it("gom theo lần lưu: dòng sau của cùng lần lưu ghi 'cùng lần lưu'; người sửa vắng → 'Không rõ'", async () => {
    open(() => page([METHOD_UPDATE, CELL_CREATE, RULE_DELETE]));
    const first = (await screen.findByText("Cần soát")).closest("tr") as HTMLElement;
    expect(within(first).getByText("Võ Thị Điều Phối")).toBeInTheDocument();
    expect(within(first).getByText("Xưởng nhận thêm màu")).toBeInTheDocument();
    const second = screen.getByText("SCREEN · CUP_PAPER · Một mặt").closest("tr") as HTMLElement;
    expect(within(second).getByText("cùng lần lưu")).toBeInTheDocument();
    const third = screen.getByText("Khách không in").closest("tr") as HTMLElement;
    expect(within(third).getByText("Không rõ")).toBeInTheDocument();
    expect(within(third).getByText("Xoá")).toBeInTheDocument();
  });

  it("lọc cấp trên header → gửi tier, về trang đầu", async () => {
    const { spy } = open(() => page([METHOD_UPDATE]));
    const user = userEvent.setup();
    await screen.findByText("Cần soát");
    await user.click(screen.getByRole("button", { name: /Lọc Cấp/ }));
    await user.click(await screen.findByRole("option", { name: "Ô ma trận" }));
    await waitFor(() =>
      expect(spy.mock.lastCall?.[0]).toMatchObject({ tier: "MATRIX_CELL", page: 0 }),
    );
  });

  it("cùng mã kraft-white: dòng của túi và của hộp hiện mỗi bên một tên", async () => {
    open(() => page([BAG_TYPE_UPDATE, BOX_TYPE_UPDATE]));
    const box = (await screen.findByText("Bìa kraft trắng")).closest("tr") as HTMLElement;
    expect(within(box).getByText("BOX_WHITE")).toBeInTheDocument();
    const bag = screen.getByText("Kraft trắng").closest("tr") as HTMLElement;
    expect(within(bag).getByText("BAG_WHITE")).toBeInTheDocument();
  });

  it("mở từ link ?material=: viên lọc nói rõ chất liệu của hộp, không lẫn với giấy của túi", async () => {
    const { spy } = open(() => page([]), "?material=m-box-kraft-white");
    expect(await screen.findByText("kraft-white · Hộp")).toBeInTheDocument();
    expect(spy.mock.lastCall?.[0]).toMatchObject({ printMaterialId: "m-box-kraft-white" });
  });

  it("trống → 'Chưa có thay đổi'", async () => {
    open(() => page([]));
    expect(await screen.findByText("Chưa có thay đổi")).toBeInTheDocument();
  });
});
