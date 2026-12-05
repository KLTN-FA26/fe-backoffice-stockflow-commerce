import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCT_PERMISSIONS, VARIANT_PERMISSIONS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { installApi, renderApp } from "../product-test-utils";
import { ProductAttributesSection } from "./ProductAttributesSection";

import type { ProductStatus } from "../types";

const PRODUCT = "11111111-1111-4111-8111-111111111111";
const attributes = {
  productId: PRODUCT,
  axes: [
    {
      attributeId: "a-color",
      code: "COLOR",
      name: "Màu sắc",
      dataType: "COLOR",
      sortOrder: 0,
      options: [
        {
          valueId: "w",
          code: "WHT",
          label: "Trắng",
          hexColor: "#FFFFFF",
          valueNumber: null,
          active: true,
          usedByVariant: true,
        },
        {
          valueId: "o",
          code: "OLD",
          label: "Cũ",
          hexColor: "#111111",
          valueNumber: null,
          active: false,
          usedByVariant: false,
        },
      ],
    },
  ],
  descriptives: [
    {
      attributeId: "t",
      code: "MATERIAL",
      name: "Chất liệu",
      dataType: "TEXT",
      unit: null,
      sortOrder: 0,
      values: [],
      text: null,
      number: null,
      bool: null,
    },
    {
      attributeId: "n",
      code: "WEIGHT",
      name: "Khối lượng",
      dataType: "NUMBER",
      unit: "kg",
      sortOrder: 1,
      values: [],
      text: null,
      number: null,
      bool: null,
    },
    {
      attributeId: "b",
      code: "ORGANIC",
      name: "Hữu cơ",
      dataType: "BOOLEAN",
      unit: null,
      sortOrder: 2,
      values: [],
      text: null,
      number: null,
      bool: null,
    },
    {
      attributeId: "s",
      code: "ORIGIN",
      name: "Xuất xứ",
      dataType: "SELECT",
      unit: null,
      sortOrder: 3,
      values: [],
      text: null,
      number: null,
      bool: null,
    },
  ],
};

afterEach(() => vi.restoreAllMocks());

function setup(permissions: string[]) {
  installApi({
    permissions,
    get: (url) => (url === `/products/${PRODUCT}/attributes` ? attributes : undefined),
  });
}
const renderSection = (status: ProductStatus) =>
  renderApp(<ProductAttributesSection productId={PRODUCT} status={status} />);

describe("ProductAttributesSection — GET /products/{id}/attributes", () => {
  // Sản phẩm chỉ khai báo thuộc tính mô tả; giá trị ở từng quy cách (kltn-docs 13 chốt lại 2026-12-04).
  it("hiện trục (giá trị kèm màu, giá trị đã vô hiệu) và danh sách thuộc tính mô tả khai báo", async () => {
    setup([]);
    renderSection("Published");
    expect(await screen.findByText("Trắng")).toBeInTheDocument();
    // giá trị đã vô hiệu: gạch ngang, chú thích "<nhãn> — Đã vô hiệu" (title) thay chữ "(đã vô hiệu)"
    expect(screen.getByTitle("Cũ — Đã vô hiệu")).toHaveTextContent("Cũ");
    expect(screen.getByTitle("Cũ — Đã vô hiệu")).toHaveClass("line-through");
    expect(screen.getByText("Chất liệu")).toBeInTheDocument();
    expect(screen.getByText("Khối lượng")).toBeInTheDocument();
    expect(screen.getByText("(kg)")).toBeInTheDocument();
    expect(screen.getByText("Xuất xứ")).toBeInTheDocument();
  });

  it("nút Sửa trục cần product-variants:UPDATE; Sửa danh sách thuộc tính mô tả cần product-products:UPDATE — hai quyền khác nhau", async () => {
    setup([VARIANT_PERMISSIONS.update]);
    renderSection("Draft");
    await screen.findByText("Trắng");
    expect(screen.getByRole("button", { name: /Sửa trục/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sửa danh sách/ })).not.toBeInTheDocument();
  });

  it("chỉ có quyền sửa nội dung sản phẩm: sửa được thuộc tính mô tả, không sửa được trục", async () => {
    setup([PRODUCT_PERMISSIONS.update]);
    renderSection("Published");
    await screen.findByText("Trắng");
    expect(screen.getByRole("button", { name: /Sửa danh sách/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sửa trục/ })).not.toBeInTheDocument();
  });

  it("Ngừng kinh doanh: không nhận thay đổi → không có nút sửa dù có đủ quyền", async () => {
    setup([VARIANT_PERMISSIONS.update, PRODUCT_PERMISSIONS.update]);
    renderSection("Discontinued");
    await screen.findByText("Trắng");
    expect(screen.queryByRole("button", { name: /Sửa/ })).not.toBeInTheDocument();
  });

  // Docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới): chỉ Ngừng kinh doanh không nhận thay đổi.
  it("đã xuất bản / ngừng xuất bản vẫn sửa được (BE chỉ chặn ngừng kinh doanh)", async () => {
    setup([VARIANT_PERMISSIONS.update, PRODUCT_PERMISSIONS.update]);
    renderSection("Unpublished");
    await screen.findByText("Trắng");
    expect(screen.getAllByRole("button", { name: /Sửa/ })).toHaveLength(2);
  });

  it("sản phẩm chưa có trục / mô tả: nói rõ, không để trống", async () => {
    installApi({
      permissions: [],
      get: (url) =>
        url === `/products/${PRODUCT}/attributes`
          ? { productId: PRODUCT, axes: [], descriptives: [] }
          : undefined,
    });
    renderSection("Draft");
    expect(await screen.findByText(/Chưa có trục/)).toBeInTheDocument();
    expect(screen.getByText("Chưa có thuộc tính mô tả.")).toBeInTheDocument();
  });

  it("lỗi tải: báo bằng tiếng Việt", async () => {
    installApi({
      permissions: [],
      get: (url) => {
        if (url === `/products/${PRODUCT}/attributes`)
          throw new ApiError(404, "PRODUCT_NOT_FOUND", "x");
        return undefined;
      },
    });
    renderSection("Draft");
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tìm thấy sản phẩm.");
  });
});
