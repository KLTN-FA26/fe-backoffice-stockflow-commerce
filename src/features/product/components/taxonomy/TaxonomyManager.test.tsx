import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCT_PERMISSIONS } from "@/constants";
import { PRODUCT_TAXONOMY_PERMISSIONS } from "@/constants/permissions";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";

import { installApi, renderApp } from "../../product-test-utils";
import { TaxonomyManager } from "./TaxonomyManager";

afterEach(() => vi.restoreAllMocks());

const P = PRODUCT_PERMISSIONS;
const T = PRODUCT_TAXONOMY_PERMISSIONS;
/**
 * Migration V20270130000100 (HOP-DONG-API-1 §B1/§B2): tạo / sửa thương hiệu là `product-taxonomy:*`, cấp cho
 * người giữ `product-products:CREATE/UPDATE` trừ Sale. Đọc vẫn là `product-products:READ`.
 */
const PRODUCT_ROLES = {
  /** Quản lý kinh doanh / quản trị: đủ quyền sản phẩm + thương hiệu. */
  ecommerceAdmin: [...Object.values(P), T.create, T.update],
  /** Sale: chỉ xem thương hiệu (QUYET-DINH F3). */
  salesStaff: [P.viewPage, P.read, P.create, P.update],
  readOnly: [P.viewPage, P.read],
} satisfies Record<string, readonly string[]>;

type Routes = Record<string, () => unknown>;
const byUrl = (routes: Routes | undefined) => (url: string) => routes?.[url]?.();

const page = <T,>(items: T[]) => ({
  items,
  page: 0,
  size: Math.max(items.length, 1),
  totalElements: items.length,
  totalPages: items.length ? 1 : 0,
  hasNext: false,
  hasPrevious: false,
});

const gildan = {
  brandId: "b-gildan",
  code: "GILDAN",
  name: "Gildan",
  slug: "gildan",
  active: true,
  version: 2,
};
function setup(
  permissions: readonly string[],
  searchParams = "",
  routes: { brands?: unknown[]; post?: Routes; put?: Routes } = {},
) {
  const api = installApi({
    permissions,
    get: byUrl({
      "/brands": () => page(routes.brands ?? [gildan]),
    }),
    post: byUrl(routes.post),
    put: byUrl(routes.put),
  });
  renderApp(<TaxonomyManager />, { searchParams });
  return api;
}

describe("TaxonomyManager — Thương hiệu (đọc product-products, ghi product-taxonomy)", () => {
  it("ECOMMERCE_ADMIN: tạo thương hiệu gửi mã đã chuẩn hoá", async () => {
    const user = userEvent.setup();
    const { post } = setup(PRODUCT_ROLES.ecommerceAdmin, "", {
      post: { "/brands": () => ({ ...gildan, brandId: "b-new", code: "HANES", name: "Hanes" }) },
    });
    await user.click(await screen.findByRole("button", { name: "Tạo mới thương hiệu" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Mã/), " hanes ");
    await user.type(within(dialog).getByLabelText(/Tên/), "Hanes");
    await user.click(within(dialog).getByRole("button", { name: "Tạo thương hiệu" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/brands", {
        code: "HANES",
        name: "Hanes",
        logoUrl: undefined,
      }),
    );
  });

  it("trùng mã / slug (409) → báo ngay dưới ô mã, dialog giữ nguyên", async () => {
    const user = userEvent.setup();
    setup(PRODUCT_ROLES.ecommerceAdmin, "", {
      post: {
        "/brands": () => {
          throw new ApiError(409, "BRAND_CODE_ALREADY_EXISTS", "Brand GILDAN exists");
        },
      },
    });
    await user.click(await screen.findByRole("button", { name: "Tạo mới thương hiệu" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Mã/), "gildan");
    await user.type(within(dialog).getByLabelText(/Tên/), "Gildan 2");
    await user.click(within(dialog).getByRole("button", { name: "Tạo thương hiệu" }));
    expect(await within(dialog).findByText(/Mã đã được dùng/)).toBeInTheDocument();
  });

  it("product-taxonomy:UPDATE: sửa gửi đủ field, ngưng dùng = active false", async () => {
    const user = userEvent.setup();
    const { put } = setup([P.viewPage, P.read, T.update], "", {
      put: { "/brands/b-gildan": () => ({ ...gildan, active: false }) },
    });
    await user.click(await screen.findByText("GILDAN"));
    const dialog = await screen.findByRole("dialog", { name: /Sửa thương hiệu GILDAN/ });
    expect(within(dialog).getByLabelText(/Mã/)).toBeDisabled();
    await user.click(within(dialog).getByRole("checkbox", { name: "Đang dùng" }));
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/brands/b-gildan", {
        name: "Gildan",
        logoUrl: undefined,
        active: false,
      }),
    );
  });

  it("sửa bị người khác ghi trước (OPTIMISTIC_LOCK) → đóng dialog, toast, tải lại danh sách", async () => {
    const user = userEvent.setup();
    const toastError = vi.spyOn(toast, "error").mockImplementation(() => undefined);
    const { get } = setup(PRODUCT_ROLES.ecommerceAdmin, "", {
      put: {
        "/brands/b-gildan": () => {
          throw new ApiError(409, "OPTIMISTIC_LOCK", "changed meanwhile");
        },
      },
    });
    await user.click(await screen.findByText("GILDAN"));
    const dialog = await screen.findByRole("dialog");
    const brandCalls = () => get.mock.calls.filter(([url]) => url === "/brands").length;
    const before = brandCalls();
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    // Không để bấm Lưu lại trên dữ liệu cũ — PUT của BE không có version nên sẽ ghi đè
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(toastError).toHaveBeenCalledWith(
      "Dữ liệu đã thay đổi",
      expect.stringMatching(/Danh sách đã được tải lại/),
    );
    await waitFor(() => expect(brandCalls()).toBeGreaterThan(before));
  });

  it("SALES_STAFF (product-products CREATE/UPDATE, không product-taxonomy): không tạo, chỉ xem", async () => {
    const user = userEvent.setup();
    const { post, put } = setup(PRODUCT_ROLES.salesStaff);
    await user.click(await screen.findByText("GILDAN"));
    const dialog = await screen.findByRole("dialog", { name: /Thương hiệu GILDAN/ });
    expect(screen.queryByRole("button", { name: "Tạo mới thương hiệu" })).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Tên/)).toBeDisabled();
    expect(within(dialog).queryByRole("button", { name: "Lưu" })).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it("product-taxonomy:CREATE: có nút tạo thương hiệu", async () => {
    setup([P.viewPage, P.read, T.create]);
    expect(await screen.findByRole("button", { name: "Tạo mới thương hiệu" })).toBeInTheDocument();
  });

  it("chỉ READ: không có nút tạo, bấm dòng chỉ xem (ô khoá, không nút Lưu)", async () => {
    const user = userEvent.setup();
    setup(PRODUCT_ROLES.readOnly);
    await user.click(await screen.findByText("GILDAN"));
    const dialog = await screen.findByRole("dialog", { name: /Thương hiệu GILDAN/ });
    expect(screen.queryByRole("button", { name: "Tạo mới thương hiệu" })).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Tên/)).toBeDisabled();
    expect(within(dialog).queryByRole("button", { name: "Lưu" })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Đóng" })).toBeInTheDocument();
  });

  it("thiếu product-products:READ: không gọi /brands, báo không có quyền xem", async () => {
    const { get } = setup(
      PRODUCT_ROLES.ecommerceAdmin.filter((p) => p !== PRODUCT_PERMISSIONS.read),
    );
    expect(await screen.findByText("Bạn không có quyền xem dữ liệu")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith("/brands", expect.anything());
  });

  it("chưa có dữ liệu và lọc không ra là hai EmptyState khác nhau", async () => {
    setup(PRODUCT_ROLES.readOnly, "", { brands: [] });
    expect(await screen.findByText("Chưa có thương hiệu")).toBeInTheDocument();
  });

  it("lọc không ra → nút bỏ bộ lọc; lọc trạng thái gửi active=false", async () => {
    const { get } = setup(PRODUCT_ROLES.readOnly, "?status=inactive", { brands: [] });
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bỏ bộ lọc" })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      "/brands",
      expect.objectContaining({ params: expect.objectContaining({ active: false }) }),
    );
  });
});
