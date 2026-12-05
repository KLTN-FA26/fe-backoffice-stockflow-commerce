import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CATALOG_LISTING_PERMISSIONS, PRODUCT_PERMISSIONS } from "@/constants";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { installApi, renderApp } from "../../product-test-utils";
import { VariantStorefrontSection } from "./VariantStorefrontSection";

import type { VariantListing } from "../../variant-listing-schemas";

const BASE = "/products/p-1/variants/v-1";

const listing = (over: Partial<VariantListing> = {}): VariantListing => ({
  productId: "p-1",
  variantId: "v-1",
  sku: "LY12-TRANG",
  name: "Ly 12oz trắng",
  status: "PUBLISHED",
  productStatus: "PUBLISHED",
  slug: "ly12-trang-0000abcd",
  seoTitle: null,
  seoDescription: null,
  published: false,
  publishedAt: null,
  publishedBy: null,
  onStorefront: false,
  slugLocked: false,
  version: 0,
  ...over,
});

const render = () => renderApp(<VariantStorefrontSection productId="p-1" variantId="v-1" />);

afterEach(() => vi.restoreAllMocks());

describe("VariantStorefrontSection — quy cách trên cửa hàng (13 BR-19, docs 01 §5.2)", () => {
  // Docs 01 §5.2 (chốt lại 2026-12-04, vòng đời mới): khách thấy quy cách khi nó và sản phẩm cùng PUBLISHED.
  it.each([
    [{ published: true, onStorefront: true }, "Đang trên sàn"],
    [{ published: true, productStatus: "UNPUBLISHED" }, "Chưa lên sàn"],
    [{}, "Chưa lên sàn"],
  ])("trạng thái %o → %s", async (over, label) => {
    installApi({ permissions: [PRODUCT_PERMISSIONS.read], get: () => listing(over) });
    render();
    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it("không còn nút đánh dấu lên sàn — xuất bản quy cách là trạng thái của nó (VariantOverview)", async () => {
    const { post } = installApi({
      permissions: [PRODUCT_PERMISSIONS.approve, CATALOG_LISTING_PERMISSIONS.update],
      get: () => listing(),
    });
    render();
    await screen.findByText("Chưa lên sàn");
    expect(screen.queryByRole("button", { name: /lên sàn|Gỡ khỏi sàn/ })).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("chỉ quyền xem: không có nút Sửa", async () => {
    installApi({ permissions: [PRODUCT_PERMISSIONS.read], get: () => listing() });
    render();
    await screen.findByText("Chưa lên sàn");
    expect(screen.queryByRole("button", { name: /Sửa/ })).not.toBeInTheDocument();
  });

  it("quy cách ngừng dùng: không sửa dù có quyền", async () => {
    installApi({
      permissions: [PRODUCT_PERMISSIONS.approve, CATALOG_LISTING_PERMISSIONS.update],
      get: () => listing({ status: "OBSOLETE" }),
    });
    render();
    await screen.findByText("Chưa lên sàn");
    expect(screen.queryByRole("button", { name: /Sửa/ })).not.toBeInTheDocument();
  });

  it("đã từng lên sàn: ô đường dẫn bị khoá, lưu gửi PUT …/ecommerce kèm version", async () => {
    const { put } = installApi({
      permissions: [CATALOG_LISTING_PERMISSIONS.update],
      get: () => listing({ slugLocked: true, version: 3 }),
      put: (_url, body) => listing({ ...(body as object), slugLocked: true, version: 4 }),
    });
    render();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /Sửa/ }));
    expect(screen.getByLabelText(/Đường dẫn/)).toBeDisabled();
    await user.type(screen.getByLabelText("Tiêu đề SEO"), "Ly giấy 12oz");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(`${BASE}/ecommerce`, {
        version: 3,
        slug: "ly12-trang-0000abcd",
        seoTitle: "Ly giấy 12oz",
        seoDescription: undefined,
      }),
    );
  });

  it("đường dẫn trùng: báo lỗi tiếng Việt, gõ lại thì lỗi biến mất; mô tả không lộ mã tài liệu", async () => {
    installApi({ permissions: [CATALOG_LISTING_PERMISSIONS.update], get: () => listing() });
    vi.spyOn(api, "put").mockRejectedValueOnce(new ApiError(409, "CATALOG_SLUG_EXISTS", "x"));
    render();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /Sửa/ }));
    expect(
      screen.getByText("Quy cách đã từng lên sàn thì không đổi được đường dẫn."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/kltn-docs/)).not.toBeInTheDocument();
    const slug = screen.getByLabelText(/Đường dẫn/);
    await user.clear(slug);
    await user.type(slug, "hop-banh-m");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    const duplicate = "Đường dẫn này đã được quy cách khác dùng. Hãy chọn đường dẫn khác.";
    expect(await screen.findByText(duplicate)).toBeInTheDocument();
    await user.type(slug, "-2");
    expect(screen.queryByText(duplicate)).not.toBeInTheDocument();
  });
});
