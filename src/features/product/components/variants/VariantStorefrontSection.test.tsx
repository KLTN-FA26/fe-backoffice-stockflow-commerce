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
  status: "ACTIVE",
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

describe("VariantStorefrontSection — quy cách trên cửa hàng (13 BR-19)", () => {
  it.each([
    [{ published: true, onStorefront: true }, "Đang trên sàn"],
    [{ published: true, productStatus: "APPROVED" }, "Chờ sản phẩm xuất bản"],
    [{}, "Chưa lên sàn"],
  ])("trạng thái %o → %s", async (over, label) => {
    installApi({ permissions: [PRODUCT_PERMISSIONS.read], get: () => listing(over) });
    render();
    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it("chỉ quyền xem: không có nút Sửa và nút đánh dấu", async () => {
    installApi({ permissions: [PRODUCT_PERMISSIONS.read], get: () => listing() });
    render();
    await screen.findByText("Chưa lên sàn");
    expect(screen.queryByRole("button", { name: /Sửa/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /lên sàn/ })).not.toBeInTheDocument();
  });

  it("quyền xuất bản: đánh dấu gửi POST …/publication, đã đánh dấu thì gỡ gửi …/unpublication", async () => {
    let current = listing();
    const { post } = installApi({
      permissions: [PRODUCT_PERMISSIONS.approve],
      get: () => current,
      post: (url) => {
        current = listing({
          published: url.endsWith("/publication"),
          onStorefront: url.endsWith("/publication"),
        });
        return current;
      },
    });
    render();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Đánh dấu lên sàn" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`${BASE}/publication`));
    await user.click(await screen.findByRole("button", { name: "Gỡ khỏi sàn" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`${BASE}/unpublication`));
  });

  it("sản phẩm chưa xuất bản: nút đánh dấu bị khoá kèm lý do, không gửi gì (13 BR-19, 2026-12-04)", async () => {
    const { post } = installApi({
      permissions: [PRODUCT_PERMISSIONS.approve],
      get: () => listing({ productStatus: "APPROVED" }),
    });
    render();
    const mark = await screen.findByRole("button", { name: "Đánh dấu lên sàn" });
    expect(mark).toBeDisabled();
    expect(mark).toHaveAccessibleDescription(
      "Sản phẩm chưa xuất bản: hãy xuất bản sản phẩm trước rồi mới đánh dấu quy cách lên sàn.",
    );
    expect(post).not.toHaveBeenCalled();
  });

  it("quy cách ngừng dùng: không sửa, không đánh dấu dù có quyền", async () => {
    installApi({
      permissions: [PRODUCT_PERMISSIONS.approve, CATALOG_LISTING_PERMISSIONS.update],
      get: () => listing({ status: "OBSOLETE" }),
    });
    render();
    await screen.findByText("Chưa lên sàn");
    expect(screen.queryByRole("button", { name: /Sửa|lên sàn/ })).not.toBeInTheDocument();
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
