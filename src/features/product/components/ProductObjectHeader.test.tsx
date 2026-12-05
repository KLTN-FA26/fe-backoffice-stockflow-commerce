/**
 * Action-gating trên header sản phẩm — docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới): Nháp → Đã xuất bản ⇄
 * Ngừng xuất bản, cả ba → Ngừng kinh doanh (cuối). Chỉ Quản lý kinh doanh / System Admin ghi; Nhân viên kinh
 * doanh chỉ xem (seed BE V20270314000100). UI-only — Backend phải re-check.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PRODUCT_LIFECYCLE_LABELS, PRODUCT_PERMISSIONS, PRODUCT_STATUS } from "@/constants";
import { renderWithProviders } from "@/test/render";

import { ProductObjectHeader } from "./ProductObjectHeader";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { Product, ProductStatus } from "@/features/product";

const role = (...codes: PermissionCode[]) => {
  const granted = new Set(codes);
  return (code: PermissionCode) => granted.has(code);
};
const { viewPage, read, create, update, approve } = PRODUCT_PERMISSIONS;
const SALES_MANAGER = role(viewPage, read, create, update, approve, PRODUCT_PERMISSIONS.delete);
const SYSTEM_ADMIN = role(...Object.values(PRODUCT_PERMISSIONS));
const SALES_STAFF = role(viewPage, read);

const product = (status: ProductStatus): Product => ({
  productId: "product-1",
  code: "PRD-1",
  name: "Ly giấy",
  type: "Standard",
  categoryId: null,
  status,
  version: 3,
  description: "",
  images: [],
  taxClass: "standard",
  brand: "Brand",
  createdAt: "2026-01-01T00:00:00Z",
  createdBy: "tester",
});

function renderHeader(status: ProductStatus, can: (code: PermissionCode) => boolean) {
  const onAction = vi.fn();
  renderWithProviders(
    <ProductObjectHeader
      product={product(status)}
      can={can}
      isPending={false}
      onAction={onAction}
    />,
  );
  return onAction;
}

const L = PRODUCT_LIFECYCLE_LABELS;
const primary = () =>
  [L.publish, L.republish, L.unpublish].filter((name) => screen.queryByRole("button", { name }));
const moreMenu = () => screen.queryByRole("button", { name: L.moreActions });

describe("ProductObjectHeader — nút theo trạng thái × vai trò", () => {
  it.each([
    [PRODUCT_STATUS.DRAFT, [L.publish], [L.discontinue, L.delete]],
    [PRODUCT_STATUS.PUBLISHED, [L.unpublish], [L.discontinue]],
    [PRODUCT_STATUS.UNPUBLISHED, [L.republish], [L.discontinue]],
  ])("Sales Manager, %s: việc chính %j, menu ⋯ %j", async (status, main, danger) => {
    renderHeader(status, SALES_MANAGER);
    expect(primary()).toEqual(main);
    const trigger = moreMenu();
    if (!trigger) throw new Error("thiếu menu ⋯");
    await userEvent.setup().click(trigger);
    const items = within(await screen.findByRole("dialog"))
      .getAllByRole("button")
      .map((button) => button.textContent);
    expect(items).toEqual(danger);
  });

  it("System Admin, Đã xuất bản: Ngừng xuất bản gọi onAction với thao tác unpublish", async () => {
    const onAction = renderHeader(PRODUCT_STATUS.PUBLISHED, SYSTEM_ADMIN);
    await userEvent.setup().click(screen.getByRole("button", { name: L.unpublish }));
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ transition: "unpublish" }));
  });

  it.each([PRODUCT_STATUS.DRAFT, PRODUCT_STATUS.PUBLISHED, PRODUCT_STATUS.UNPUBLISHED])(
    "Sales Staff (chỉ xem), %s: không có nút chuyển trạng thái nào",
    (status) => {
      renderHeader(status, SALES_STAFF);
      expect(primary()).toEqual([]);
      expect(moreMenu()).not.toBeInTheDocument();
    },
  );

  it("Ngừng kinh doanh là trạng thái cuối: kể cả System Admin không có nút nào", () => {
    renderHeader(PRODUCT_STATUS.DISCONTINUED, SYSTEM_ADMIN);
    expect(primary()).toEqual([]);
    expect(moreMenu()).not.toBeInTheDocument();
  });

  it("không có thao tác gửi duyệt / duyệt / từ chối / tạm ngưng (đã bỏ khỏi vòng đời)", () => {
    renderHeader(PRODUCT_STATUS.DRAFT, SYSTEM_ADMIN);
    for (const name of [/Gửi duyệt/, /^Duyệt/, /Từ chối/, /Tạm ngưng/, /Tiếp tục/])
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  });
});
