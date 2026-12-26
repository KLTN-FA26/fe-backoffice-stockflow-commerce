/**
 * Loại sản phẩm in và gán tay quy cách (FE-02 §B2): bảng loại, tạo / sửa, bật / tắt, mẫu chưa có loại, gán / bỏ gán tay.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { ProductTypesPage } from "..";
import { productTypeCreateFormSchema, toProductTypeBody } from "../schemas-product-type";
import { PRINT_MATERIALS } from "./print-material-fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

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
  code: "BAG_KRAFT_BROWN",
  shape: "BAG",
  name: "Túi kraft nâu",
  materials: ["kraft-brown"],
  variantCount: 0,
};
const UNMATCHED = {
  templateId: "tpl-1",
  code: "STD",
  name: "Mẫu chuẩn",
  active: true,
  variantId: "v-1",
  sku: "LY-NHUA-XYZ",
  productId: "p-1",
  shape: "CUP",
  material: "pp",
  problem: "MANUAL_TYPE_INACTIVE",
  manualTypeId: "t-old",
  manualTypeCode: "CUP_OLD",
  optionCount: 0,
};

describe("toProductTypeBody", () => {
  it("tạo: gửi code + shape; sửa: gửi version, không gửi code / shape (BE bỏ qua)", () => {
    const form = productTypeCreateFormSchema.parse({
      code: "CUP_PLA",
      shape: "CUP",
      name: "Ly PLA",
      sortOrder: "",
      materials: ["pp"],
      note: "",
    });
    expect(toProductTypeBody(form, null)).toEqual({
      code: "CUP_PLA",
      shape: "CUP",
      name: "Ly PLA",
      materials: ["pp"],
    });
    expect(toProductTypeBody(form, { version: 4 })).toEqual({
      version: 4,
      name: "Ly PLA",
      materials: ["pp"],
    });
  });
});

function openPage(
  role: "SALES_STAFF" | "SALES_MANAGER",
  routes: Parameters<typeof mockApi>[1] = {},
  search = "",
) {
  const api = mockApi(role, {
    ...routes,
    get: {
      "/print-product-types": () => [CUP, BAG],
      "/print-materials": () => PRINT_MATERIALS,
      "/print-product-types/unmatched": () => [UNMATCHED],
      ...routes.get,
    },
  });
  renderScreen(<ProductTypesPage />, role, search);
  return api;
}

describe("Bảng loại sản phẩm in", () => {
  it("hiện mã, tên, hình dạng, chất liệu; Sale không tạo được", async () => {
    openPage("SALES_STAFF");
    expect(await screen.findByText("CUP_PAPER_WHITE")).toBeInTheDocument();
    expect(await screen.findByText("Giấy trắng")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tạo mới loại sản phẩm in" })).toBeDisabled();
  });

  it("tạo loại: gửi code, shape, materials đã tick", async () => {
    const api = openPage("SALES_MANAGER", {
      post: { "/print-product-types": () => ({ ...BAG, id: "t-new" }) },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Tạo mới loại sản phẩm in" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Mã loại"), "CUP_PLA");
    await user.type(within(dialog).getByLabelText("Tên loại"), "Ly PLA");
    await user.click(within(dialog).getByRole("checkbox", { name: "Nhựa PP" }));
    await user.click(within(dialog).getByRole("button", { name: "Tạo loại" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/print-product-types", {
        code: "CUP_PLA",
        shape: "CUP",
        name: "Ly PLA",
        materials: ["pp"],
      }),
    );
  });

  it("tạo loại hộp: chọn Hộp thì chỉ còn bìa của hộp, không lẫn giấy cùng mã của túi", async () => {
    const api = openPage("SALES_MANAGER", {
      post: { "/print-product-types": () => ({ ...BAG, id: "t-new", shape: "BOX" }) },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Tạo mới loại sản phẩm in" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Mã loại"), "BOX_KRAFT_WHITE");
    await user.type(within(dialog).getByLabelText("Tên loại"), "Hộp giấy trắng");
    await user.click(within(dialog).getByLabelText("Hình dạng"));
    await user.click(await screen.findByRole("option", { name: "Hộp" }));
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(1);
    await user.click(within(dialog).getByRole("checkbox", { name: "Bìa kraft trắng" }));
    await user.click(within(dialog).getByRole("button", { name: "Tạo loại" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/print-product-types", {
        code: "BOX_KRAFT_WHITE",
        shape: "BOX",
        name: "Hộp giấy trắng",
        materials: ["kraft-white"],
      }),
    );
  });

  it("chất liệu đã thuộc loại khác (409 MATERIAL_TAKEN) → báo câu tiếng Việt", async () => {
    openPage("SALES_MANAGER", {
      post: {
        "/print-product-types": () => {
          throw apiError(409, "PRINT_PRODUCT_TYPE_MATERIAL_TAKEN");
        },
      },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Tạo mới loại sản phẩm in" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Mã loại"), "CUP_X");
    await user.type(within(dialog).getByLabelText("Tên loại"), "Ly X");
    await user.click(within(dialog).getByRole("button", { name: "Tạo loại" }));
    expect(
      await within(dialog).findAllByText(
        "Chất liệu đã thuộc một loại đang dùng khác cùng hình dạng.",
      ),
    ).not.toHaveLength(0);
  });

  it("tắt loại: gửi /deactivation {version}", async () => {
    const api = openPage("SALES_MANAGER", {
      post: { "/print-product-types/t-cup/deactivation": () => ({ ...CUP, status: "INACTIVE" }) },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Thao tác — CUP_PAPER_WHITE" }));
    await user.click(await screen.findByRole("button", { name: "Tắt loại" }));
    const dialog = await screen.findByRole("dialog", { name: "Tắt loại sản phẩm in?" });
    await user.click(within(dialog).getByRole("button", { name: "Tắt loại" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/print-product-types/t-cup/deactivation", {
        version: 2,
      }),
    );
  });
});

describe("Mẫu chưa có loại", () => {
  it("hiện lý do; gán loại: chưa có gán tay → PUT không kèm version, chỉ loại cùng hình dạng", async () => {
    const api = openPage(
      "SALES_MANAGER",
      {
        get: { "/print-variant-types/v-1": () => null },
        put: {
          "/print-variant-types/v-1": () => ({
            id: "vt",
            variantId: "v-1",
            sku: "LY-NHUA-XYZ",
            printProductTypeId: "t-cup",
            productTypeCode: "CUP_PAPER_WHITE",
            productTypeName: "Ly giấy trắng",
            productTypeStatus: "ACTIVE",
            version: 0,
          }),
        },
      },
      "?tab=unmatched",
    );
    const user = userEvent.setup();
    expect(await screen.findByText("Loại gán tay đã tắt")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Thao tác — LY-NHUA-XYZ" }));
    await user.click(await screen.findByRole("button", { name: "Gán loại" }));
    const dialog = await screen.findByRole("dialog", { name: "Gán loại cho quy cách LY-NHUA-XYZ" });
    await user.click(within(dialog).getByRole("combobox"));
    expect(screen.queryByRole("option", { name: /Túi kraft nâu/ })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("option", { name: /Ly giấy trắng/ }));
    await user.click(within(dialog).getByRole("button", { name: "Gán loại" }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith("/print-variant-types/v-1", {
        printProductTypeId: "t-cup",
      }),
    );
  });

  it("bỏ gán tay: đọc version rồi DELETE kèm ?version=", async () => {
    const api = openPage(
      "SALES_MANAGER",
      {
        get: {
          "/print-variant-types/v-1": () => ({
            id: "vt",
            variantId: "v-1",
            sku: "LY-NHUA-XYZ",
            printProductTypeId: "t-old",
            productTypeCode: "CUP_OLD",
            productTypeName: "Ly cũ",
            productTypeStatus: "INACTIVE",
            version: 5,
          }),
        },
        delete: { "/print-variant-types/v-1": () => undefined },
      },
      "?tab=unmatched",
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Thao tác — LY-NHUA-XYZ" }));
    await user.click(await screen.findByRole("button", { name: "Bỏ gán tay" }));
    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith("/print-variant-types/v-1", {
        params: { version: 5 },
      }),
    );
  });
});
