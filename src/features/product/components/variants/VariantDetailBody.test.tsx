/**
 * Trang chi tiết quy cách: mục "Quy cách in" do trang đưa vào (chỉ sản phẩm in theo mẫu), khung hồ sơ với vòng đời, lời
 * nhắc thiếu thùng, và các tab.
 */
import { screen, within } from "@testing-library/react";
import userEvent, { PointerEventsCheckLevel } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  CUSTOMIZATION_TEMPLATE_PERMISSIONS,
  PRODUCT_PERMISSIONS,
  UI_LABELS,
  VARIANT_PERMISSIONS,
} from "@/constants";

import { installApi, renderApp } from "../../product-test-utils";
import { beVariantSchema } from "../../variant-schemas";
import { VariantDetailBody } from "./VariantDetailBody";

import type { Variant } from "../../variant-schemas";

const C = UI_LABELS.cartonSpec;
const T = UI_LABELS.product.variants.detail;
const PRODUCT = "11111111-1111-4111-8111-111111111111";
const PERMS: string[] = [
  PRODUCT_PERMISSIONS.read,
  PRODUCT_PERMISSIONS.update,
  VARIANT_PERMISSIONS.update,
  CUSTOMIZATION_TEMPLATE_PERMISSIONS.read,
];
const A = beVariantSchema.parse({
  variantId: "v-a",
  productId: PRODUCT,
  sku: "CUP-A",
  name: "CUP-A",
  status: "PUBLISHED",
  defaultVariant: false,
  position: 0,
  version: 0,
  options: [],
  rotatable: true,
});
const HREF = ADMIN_ROUTES.products.printConfig(PRODUCT, A.variantId);
const UNITS = `/products/${PRODUCT}/variants/${A.variantId}/uom-conversions`;

afterEach(() => vi.restoreAllMocks());

function setup(
  customizable: boolean,
  permissions: readonly string[] = PERMS,
  variant: Variant = A,
  searchParams = "",
) {
  installApi({
    permissions,
    get: (url) => {
      if (url === UNITS) {
        return {
          items: [
            {
              id: "u-base",
              sku: A.sku,
              unitOfMeasure: "EACH",
              factor: 1,
              base: true,
              defaultPurchase: true,
              active: true,
              version: 0,
              defaultShipping: true,
            },
          ],
          page: 0,
          size: 200,
          totalElements: 1,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        };
      }
      if (url.endsWith("/media")) return [];
      return undefined;
    },
  });
  renderApp(
    <VariantDetailBody
      productId={PRODUCT}
      productName="Ly giấy"
      variant={variant}
      productPublished
      acceptsChanges
      customizable={customizable}
      printSlot={({ sku, configHref }) => (
        <>
          <p>in:{sku}</p>
          {configHref && <a href={configHref}>{SLOT}</a>}
        </>
      )}
    />,
    { searchParams },
  );
  return userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never });
}

const SLOT = "Quy cách in của trang";
const link = () => screen.findByRole("link", { name: SLOT });

describe("Trang quy cách: mục Quy cách in", () => {
  it("sản phẩm in theo mẫu: trang đưa SKU và link cấu hình in vào mục", async () => {
    setup(true);
    expect(await link()).toHaveAttribute("href", HREF);
    expect(screen.getByText(`in:${A.sku}`)).toBeInTheDocument();
  });

  it("không có quyền đọc cấu hình in: mục vẫn có, không kèm link", async () => {
    setup(
      true,
      PERMS.filter((code) => code !== CUSTOMIZATION_TEMPLATE_PERMISSIONS.read),
    );
    expect(await screen.findByText(`in:${A.sku}`)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: SLOT })).toBeNull();
  });

  it("sản phẩm tiêu chuẩn: không có mục Quy cách in và SKU khách", async () => {
    setup(false);
    await screen.findByText(C.none);
    expect(screen.queryByText(`in:${A.sku}`)).toBeNull();
    expect(screen.queryByRole("heading", { name: /SKU khách/ })).toBeNull();
  });

  it("SKU riêng cũ của khách (chữ ký OWNED-SKU:): có câu giải thích, không có quy cách in, thùng, cửa hàng", async () => {
    setup(true, PERMS, { ...A, attributeSignature: `OWNED-SKU:${A.sku}` });
    expect(await screen.findByText(UI_LABELS.product.variants.customerSkuHint)).toBeInTheDocument();
    expect(screen.queryByText(`in:${A.sku}`)).toBeNull();
    expect(screen.queryByRole("tab", { name: "Quy cách thùng" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Trên cửa hàng" })).toBeNull();
    expect(screen.queryByText(T.cartonMissingCustom)).toBeNull();
  });
});

describe("Trang quy cách: khung hồ sơ và vòng đời", () => {
  const steps = () =>
    within(screen.getByRole("list", { name: T.lifecycle })).getAllByRole("listitem");

  it("bốn bước vòng đời, bước hiện tại theo trạng thái", async () => {
    setup(true, PERMS, { ...A, status: "UNPUBLISHED", unpublishedCause: "PRODUCT" });
    await screen.findByText(C.none);
    expect(steps().map((step) => step.textContent)).toEqual([
      "Nháp",
      "Đã xuất bản",
      "Ngừng xuất bản",
      "Ngừng dùng",
    ]);
    expect(steps().find((s) => s.getAttribute("aria-current") === "step")).toHaveTextContent(
      "Ngừng xuất bản",
    );
  });

  it.each([
    [null, ["Nháp", "Ngừng dùng"]],
    ["2026-12-01T03:00:00Z", ["Nháp", "Đã xuất bản", "Ngừng dùng"]],
  ])(
    "ngừng dùng (xuất bản lúc %s): chỉ kể bước đã qua, không nút nào",
    async (publishedAt, expected) => {
      setup(true, PERMS, { ...A, status: "OBSOLETE", publishedAt });
      await screen.findByText(C.none);
      expect(steps().map((step) => step.textContent)).toEqual(expected);
      expect(screen.queryByRole("button", { name: T.edit })).toBeNull();
      expect(screen.queryByRole("button", { name: "Xuất bản" })).toBeNull();
    },
  );

  it("chưa khai thùng: nhắc ngay dưới khung hồ sơ, kể cả khi đang ở tab khác", async () => {
    setup(true, PERMS, A, "?tab=description");
    expect(await screen.findByText(T.cartonMissingCustom)).toBeVisible();
    expect(screen.getByText(T.noCarton)).toBeInTheDocument();
  });
});

describe("Trang quy cách: tab", () => {
  it("chuyển tab qua lại không mất mô tả đang soạn dở", async () => {
    const user = setup(true);
    await user.click(await screen.findByRole("tab", { name: T.tabs.description }));
    const panel = screen.getByRole("tabpanel", { name: T.tabs.description });
    await user.click(within(panel).getAllByRole("button")[0] as HTMLElement);
    const box = await within(panel).findByRole("textbox");
    // jsdom gõ chữ có dấu vào ô soạn thảo bị đảo thứ tự: chỉ cần biết chữ đã gõ còn nguyên
    await user.type(box, "abc");
    const draft = box.textContent;
    expect(draft).not.toBe("");
    await user.click(screen.getByRole("tab", { name: T.tabs.carton }));
    expect(box).not.toBeVisible();
    await user.click(screen.getByRole("tab", { name: T.tabs.description }));
    expect(within(panel).getByRole("textbox")).toHaveTextContent(draft);
  });
});
