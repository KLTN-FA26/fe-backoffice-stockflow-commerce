/**
 * Tra quy cách (FE-02 §B5) và ngoại lệ theo quy cách (§B3): lựa chọn in kèm nguồn giá trị, ô chưa dùng được, thêm / xoá
 * ngoại lệ, quyền theo vai.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { PrintRulesPage } from "..";
import { overrideSummary, ruleFormValues, toVariantRuleBody } from "../rules-selectors";
import { variantRuleFormSchema } from "../schemas-rules";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const OPTION = {
  printMethodId: "m-screen",
  methodCode: "SCREEN",
  methodName: "In lụa",
  printLayout: "ONE_SIDE",
  maxColours: 3,
  overLimitPolicy: "BLOCK",
  frameWidthMm: 60,
  safeTopMm: 3,
  safeBottomMm: 3,
  safeSideMm: 3,
  bleedMm: 3,
  sources: { maxColours: "EXCEPTION", frameWidthMm: "MATRIX", bleedMm: "MATRIX" },
  minOrderQuantity: 1000,
  leadTimeDays: 5,
};
const EFFECTIVE = {
  variantId: "v-12oz",
  sku: "LY-GIAY-DEMO-12OZ",
  variantName: "Ly giấy 12 oz",
  templates: [
    {
      templateId: "tpl",
      code: "STD",
      name: "Mẫu in thân ly 12 oz",
      active: true,
      shape: "CUP",
      productTypeName: "Ly giấy trắng",
      typeSource: "AUTOMATIC",
      options: [OPTION],
      incomplete: [{ methodCode: "OFFSET", printLayout: "FULL_WRAP", problem: "BAND" }],
    },
  ],
};
const RULE = {
  id: "r-1",
  variantId: "v-12oz",
  printMethodId: "m-screen",
  methodCode: "SCREEN",
  methodName: "In lụa",
  printLayout: "ONE_SIDE",
  allowed: true,
  maxColours: 1,
  reason: "Khách chỉ in một màu",
  version: 4,
};

describe("toVariantRuleBody / overrideSummary", () => {
  const form = (patch: Record<string, unknown>) =>
    variantRuleFormSchema.parse({
      ...ruleFormValues(null),
      printMethodId: "m",
      printLayout: "ONE_SIDE",
      reason: "Lý do",
      ...patch,
    });

  it("ô trống không gửi (theo ma trận); có số thì gửi số; sửa thì kèm version", () => {
    expect(toVariantRuleBody(form({ maxColours: "1" }), "v", { version: 4 })).toEqual({
      variantId: "v",
      printMethodId: "m",
      printLayout: "ONE_SIDE",
      allowed: true,
      maxColours: 1,
      reason: "Lý do",
      version: 4,
    });
  });

  it("tắt ô (allowed=false) → không gửi giá trị nào (BE từ chối)", () => {
    const body = toVariantRuleBody(
      form({ allowed: false, maxColours: "1", bleedMm: "3" }),
      "v",
      null,
    );
    expect(body).not.toHaveProperty("maxColours");
    expect(body).not.toHaveProperty("bleedMm");
    expect(body).toMatchObject({ allowed: false });
  });

  it("lý do bắt buộc", () => {
    expect(
      variantRuleFormSchema.safeParse({
        ...ruleFormValues(null),
        printMethodId: "m",
        printLayout: "ONE_SIDE",
      }).success,
    ).toBe(false);
  });

  it("overrideSummary: '1 màu'; không giá trị riêng → 'Theo ma trận'", () => {
    expect(overrideSummary(RULE as never)).toBe("1 màu");
    expect(overrideSummary({ ...RULE, maxColours: null } as never)).toBe("Theo ma trận");
  });
});

function open(role: "SALES_STAFF" | "SALES_MANAGER", routes: Parameters<typeof mockApi>[1] = {}) {
  const api = mockApi(role, {
    ...routes,
    get: {
      "/print-methods/effective": () => EFFECTIVE,
      "/print-variant-rules": () => [RULE],
      "/print-methods": () => [
        {
          id: "m-screen",
          code: "SCREEN",
          name: "In lụa",
          status: "ACTIVE",
          version: 1,
          inkMode: "SPOT",
          maxColours: 3,
          whiteInk: true,
          whiteCounts: true,
          whiteUnderbase: true,
          toneMode: "SOLID",
          specialInks: false,
          overLimitPolicy: "BLOCK",
          taperedCupArtwork: "FLAT_DEVELOPED",
          sortOrder: 1,
        },
      ],
      ...routes.get,
    },
  });
  renderScreen(<PrintRulesPage />, role, "?sku=LY-GIAY-DEMO-12OZ");
  return api;
}

describe("Tra quy cách", () => {
  it("chưa nhập: bảng lựa chọn in vẫn có header, lời nhắc nằm trong bảng; gõ SKU thì tự tra (không nút Tra)", async () => {
    const user = userEvent.setup();
    const api = mockApi("SALES_STAFF", {
      get: {
        "/print-methods/effective": () => EFFECTIVE,
        "/print-variant-rules": () => [],
        "/print-methods": () => [],
      },
    });
    renderScreen(<PrintRulesPage />, "SALES_STAFF");
    expect(await screen.findByText("Nhập SKU quy cách")).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Cách in · kiểu vùng in" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tra" })).not.toBeInTheDocument();
    await user.type(
      screen.getByPlaceholderText("Tra SKU quy cách, vd LY-GIAY-DEMO-12OZ"),
      "ly-giay-demo-12oz",
    );
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        "/print-methods/effective",
        expect.objectContaining({ params: { sku: "LY-GIAY-DEMO-12OZ" } }),
      ),
    );
  });

  it("gửi sku; hiện lựa chọn in kèm nguồn (Ngoại lệ / Ma trận), ô chưa dùng được kèm lý do", async () => {
    const api = open("SALES_STAFF");
    const panel = await screen.findByRole("region", { name: "Mẫu STD · Mẫu in thân ly 12 oz" });
    expect(within(panel).getByText("In lụa · Một mặt")).toBeInTheDocument();
    expect(within(panel).getByText("Ngoại lệ")).toBeInTheDocument();
    expect(within(panel).getAllByText("Ma trận").length).toBeGreaterThan(0);
    expect(within(panel).getByText(/Khung không vừa dải in/)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(
      "/print-methods/effective",
      expect.objectContaining({ params: { sku: "LY-GIAY-DEMO-12OZ" } }),
    );
    expect(screen.getByPlaceholderText("Tra SKU quy cách, vd LY-GIAY-DEMO-12OZ")).toHaveValue(
      "LY-GIAY-DEMO-12OZ",
    );
  });

  it("mẫu hộp: lựa chọn in và ô chưa dùng được đều gọi tên mặt của hộp", async () => {
    const [template] = EFFECTIVE.templates;
    const box = {
      ...template,
      name: "Sáu mặt hộp",
      shape: "BOX",
      productTypeName: "Hộp giấy trắng",
      options: [
        { ...OPTION, frameWidthMm: undefined },
        { ...OPTION, frameWidthMm: undefined, printLayout: "FULL_WRAP" },
      ],
      incomplete: [{ methodCode: "OFFSET", printLayout: "TWO_SIDES", problem: "BAND" }],
    };
    open("SALES_STAFF", {
      get: { "/print-methods/effective": () => ({ ...EFFECTIVE, templates: [box] }) },
    });
    const panel = await screen.findByRole("region", { name: "Mẫu STD · Sáu mặt hộp" });
    expect(within(panel).getByText("In lụa · Mặt nắp")).toBeInTheDocument();
    expect(within(panel).getByText("In lụa · Cả sáu mặt")).toBeInTheDocument();
    expect(within(panel).getByText(/^OFFSET · Mặt nắp và mặt trước:/)).toBeInTheDocument();
  });

  it("link lịch sử nói rõ phạm vi: 'Lịch sử ngoại lệ & gán loại' lọc ?variant=, tooltip khi rê chuột", async () => {
    const user = userEvent.setup();
    open("SALES_STAFF");
    const link = await screen.findByRole("link", { name: /Lịch sử ngoại lệ & gán loại/ });
    expect(link.getAttribute("href")).toContain(`variant=${EFFECTIVE.variantId}`);
    await user.hover(link);
    expect(
      (await screen.findAllByText(/Chỉ gồm thay đổi riêng của quy cách này/)).length,
    ).toBeGreaterThan(0);
  });

  it("không có quy cách (404) → 'Không có quy cách này' trong thân bảng, header bảng vẫn hiện", async () => {
    open("SALES_STAFF", {
      get: {
        "/print-methods/effective": () => {
          throw apiError(404, "VARIANT_NOT_FOUND");
        },
      },
    });
    expect(await screen.findByText("Không có quy cách này")).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Cách in · kiểu vùng in" }),
    ).toBeInTheDocument();
  });

  it("Sale chỉ xem: không có nút Thêm ngoại lệ", async () => {
    open("SALES_STAFF");
    expect(await screen.findByText("Khách chỉ in một màu")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thêm ngoại lệ" })).not.toBeInTheDocument();
  });
});

describe("Ngoại lệ theo quy cách", () => {
  it("thêm ngoại lệ: PUT /print-variant-rules đúng body", async () => {
    const api = open("SALES_MANAGER", { put: { "/print-variant-rules": () => RULE } });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Thêm ngoại lệ" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("combobox", { name: "Cách in" }));
    await user.click(await screen.findByRole("option", { name: "In lụa · SCREEN" }));
    await user.click(within(dialog).getByRole("combobox", { name: "Kiểu vùng in" }));
    await user.click(await screen.findByRole("option", { name: "Hai mặt" }));
    await user.type(within(dialog).getByLabelText("Tối đa màu"), "1");
    await user.type(within(dialog).getByLabelText("Lý do (bắt buộc)"), "Khách chỉ in một màu");
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith("/print-variant-rules", {
        variantId: "v-12oz",
        printMethodId: "m-screen",
        printLayout: "TWO_SIDES",
        allowed: true,
        maxColours: 1,
        reason: "Khách chỉ in một màu",
      }),
    );
  });

  it("xoá ngoại lệ: xác nhận rồi DELETE kèm version", async () => {
    const api = open("SALES_MANAGER", { delete: { "/print-variant-rules/r-1": () => undefined } });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Thao tác — SCREEN ONE_SIDE" }));
    await user.click(await screen.findByRole("button", { name: "Xoá" }));
    const dialog = await screen.findByRole("dialog", { name: "Xoá ngoại lệ?" });
    await user.click(within(dialog).getByRole("button", { name: "Xoá" }));
    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith("/print-variant-rules/r-1", {
        params: { version: 4 },
      }),
    );
  });
});
