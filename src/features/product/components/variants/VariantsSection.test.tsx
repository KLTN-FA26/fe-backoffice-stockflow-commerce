import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  INVENTORY_ITEM_PERMISSIONS,
  PRODUCT_PERMISSIONS,
  UI_LABELS,
  VARIANT_PERMISSIONS,
} from "@/constants";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import { ProductVariantsSection } from "../ProductVariantsSection";
import { VariantDetailBody } from "./VariantDetailBody";

import type { PermissionCode } from "@/lib/auth";

// Bấm dòng biến thể → router.push sang trang biến thể. Harness nghe push và dựng nội dung trang đó ngay dưới bảng.
const nav = vi.hoisted(() => ({ push: vi.fn<(url: string) => void>(), open: (_id: string) => {} }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: (url: string) => {
      nav.push(url);
      nav.open(url.split("/").at(-1) ?? "");
    },
  }),
}));

const PAGE = "Trang quy cách";
const PRODUCT = "11111111-1111-4111-8111-111111111111";
const variant = (over: Record<string, unknown> = {}) => ({
  variantId: "v-1",
  productId: PRODUCT,
  sku: "CUP-12OZ",
  name: "Ly 12oz",
  status: "PUBLISHED",
  defaultVariant: true,
  attributeSignature: "SIZE=12OZ",
  position: 0,
  obsoletedAt: null,
  version: 0,
  options: [
    {
      attributeId: "a-size",
      attributeCode: "SIZE",
      valueId: "v-12oz",
      valueCode: "12OZ",
      label: "12oz",
    },
  ],
  // BE #490 `VariantResponse.rotatable`; không còn `inventoryItemId` (BE #491)
  rotatable: true,
  ...over,
});
/** `GET /products/{id}/attributes`: một trục kích cỡ hai giá trị → sinh ma trận được. */
const attributes = {
  productId: PRODUCT,
  axes: [
    {
      attributeId: "a-size",
      code: "SIZE",
      name: "Kích cỡ",
      dataType: "SELECT",
      sortOrder: 0,
      options: [
        { valueId: "v-12oz", code: "12OZ", label: "12oz", active: true, usedByVariant: true },
        { valueId: "v-16oz", code: "16OZ", label: "16oz", active: true, usedByVariant: false },
      ],
    },
  ],
  descriptives: [],
};
/** BE `UomConversionResponse` — đơn vị cơ sở (cỡ / khối lượng của hồ sơ) rồi các đơn vị đóng gói. */
const unit = (over: Record<string, unknown> = {}) => ({
  id: "u-base",
  sku: "CUP-12OZ",
  unitOfMeasure: "EACH",
  factor: 1,
  base: true,
  weightKg: 0.02,
  defaultPurchase: true,
  active: true,
  version: 0,
  defaultShipping: false,
  ...over,
});
const CARTON = unit({
  id: "u-carton",
  unitOfMeasure: "CARTON",
  factor: 50,
  base: false,
  weightKg: "10.5",
  lengthCm: 40,
  widthCm: 30,
  heightCm: 25,
  defaultPurchase: false,
  version: 3,
  defaultShipping: true,
});
const UNITS_URL = `/products/${PRODUCT}/variants/v-1/uom-conversions`;
const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 200,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

afterEach(() => vi.restoreAllMocks());
beforeAll(() => {
  // jsdom không có ResizeObserver mà Checkbox (Radix) của dialog quy cách thùng dùng
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

function mockBe(
  permissions: readonly PermissionCode[],
  variants = [variant()],
  units: unknown[] | Error = [unit(), CARTON],
) {
  vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") {
      return { data: { roles: ["TEST"], permissions: [...permissions], dataScope: "ALL" } };
    }
    if (url === `/products/${PRODUCT}/variants`) {
      return {
        data: {
          items: variants,
          page: 0,
          size: 200,
          totalElements: variants.length,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        },
      };
    }
    if (url === `/products/${PRODUCT}/attributes`) return { data: attributes };
    if (url === UNITS_URL) {
      if (units instanceof Error) throw units;
      return { data: page(units) };
    }
    if (url === `/products/${PRODUCT}/variants/v-1/media`) return { data: [] };
    throw new Error(`Không có mock cho GET ${url}`);
  });
  const post = vi.spyOn(api, "post").mockImplementation(async (url: string, body?: unknown) => {
    if (url.endsWith("/unpublication"))
      return {
        data: {
          productId: PRODUCT,
          variantId: "v-1",
          sku: "CUP-12OZ",
          name: "Ly 12oz",
          status: "UNPUBLISHED",
          unpublishedCause: "OWN",
          productStatus: "PUBLISHED",
          slug: "cup-12oz",
          seoTitle: null,
          seoDescription: null,
          published: false,
          publishedAt: null,
          publishedBy: null,
          onStorefront: false,
          slugLocked: true,
          version: 1,
        },
      };
    if (url === UNITS_URL) return { data: unit({ ...(body as object), id: "u-new", base: false }) };
    throw new Error(`Không có mock cho POST ${url}`);
  });
  const put = vi.spyOn(api, "put").mockImplementation(async (url: string, body?: unknown) => {
    if (url === `${UNITS_URL}/u-carton`) return { data: { ...CARTON, ...(body as object) } };
    throw new Error(`Không có mock cho PUT ${url}`);
  });
  return { post, put, get: vi.mocked(api.get) };
}

function Harness({ acceptsChanges = true }: { acceptsChanges?: boolean }) {
  const query = useQuery({
    queryKey: ["variants", PRODUCT, "list"],
    queryFn: async () => {
      const { listVariants } = await import("../../variant-api");
      return listVariants(PRODUCT);
    },
  });
  const [openedId, setOpenedId] = useState<string | null>(null);
  useEffect(() => {
    nav.open = setOpenedId;
  }, []);
  // Như trang biến thể: đọc lại từ danh sách mới nhất, đổi trạng thái thì thấy ngay giá trị BE trả.
  const opened = query.data?.find((v) => v.variantId === openedId);
  // Mục Biến thể như trên trang chi tiết: nút thêm / sinh nằm trên dòng tiêu đề.
  return (
    <>
      <ProductVariantsSection
        productId={PRODUCT}
        productCode="CUP"
        acceptsChanges={acceptsChanges}
        canRead
        query={query}
      />
      {opened && (
        <section aria-label={PAGE}>
          <VariantDetailBody
            productId={PRODUCT}
            productName="Ly giấy"
            variant={opened}
            productPublished
            acceptsChanges={acceptsChanges}
            customizable={false}
          />
        </section>
      )}
    </>
  );
}

function renderSection(props: { acceptsChanges?: boolean } = {}) {
  // useMyPermissions chỉ gọi /identity/me/permissions khi đã đăng nhập.
  useAuthStore.setState({
    user: {
      userId: "u-test",
      fullName: "Test",
      email: "t@t.vn",
      roles: [],
      username: "test",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
    impersonatedRole: null,
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NuqsTestingAdapter hasMemory>
        <Harness {...props} />
      </NuqsTestingAdapter>
    </QueryClientProvider>,
  );
}

const C = UI_LABELS.cartonSpec;
const I = INVENTORY_ITEM_PERMISSIONS;
/** Seed BE V20260928006000: WAREHOUSE_MANAGER có toàn quyền `inventory-inventory-items`. */
const WAREHOUSE_MANAGER = [PRODUCT_PERMISSIONS.read, I.viewPage, I.read, I.update];

/** Mở trang của biến thể đầu tiên. */
async function openPanel(user = userEvent.setup()) {
  await user.click(await screen.findByText("CUP-12OZ"));
  return { user, panel: await screen.findByRole("region", { name: PAGE }) };
}

describe("VariantsSection — quy cách thật (BE PR #71), không còn bảng SKU mock", () => {
  it("bấm một dòng mở trang chi tiết quy cách (không còn panel trượt)", async () => {
    mockBe([PRODUCT_PERMISSIONS.read]);
    renderSection();
    await userEvent.setup().click(await screen.findByText("CUP-12OZ"));
    expect(nav.push).toHaveBeenCalledWith(ADMIN_ROUTES.variant("v-1"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("chỉ xem: hiện quy cách, không có nút Thêm / thao tác", async () => {
    mockBe([PRODUCT_PERMISSIONS.read]);
    renderSection();
    expect(await screen.findByText("CUP-12OZ")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Thêm quy cách/ })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByText("CUP-12OZ"));
    const panel = await screen.findByRole("region", { name: PAGE });
    expect(within(panel).queryByRole("button", { name: "Ngừng xuất bản" })).not.toBeInTheDocument();
    // An option is named the way people name it; its code never shows, not even while the name is being read
    expect(within(panel).queryByText(/SIZE/)).not.toBeInTheDocument();
    expect(await within(panel).findByText("Kích cỡ")).toBeInTheDocument();
    // Quy cách thùng đọc bằng `product-products:READ`; không có quyền sửa → không có nút
    expect(await within(panel).findByText("CARTON")).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: C.edit })).not.toBeInTheDocument();
  });

  it("hiện nhãn tuỳ chọn (options) của quy cách trong bảng và panel; quy cách không có trục hiện —", async () => {
    mockBe(
      [PRODUCT_PERMISSIONS.read],
      [
        variant({
          options: [
            {
              attributeId: "a-color",
              attributeCode: "COLOR",
              valueId: "c",
              valueCode: "W",
              label: "Trắng",
            },
            {
              attributeId: "a-size",
              attributeCode: "SIZE",
              valueId: "s",
              valueCode: "12",
              label: "12oz",
            },
          ],
        }),
        variant({ variantId: "v-2", sku: "CUP-PLAIN", defaultVariant: false, options: [] }),
      ],
    );
    renderSection();
    expect(await screen.findByText("Trắng / 12oz")).toBeInTheDocument();
    expect(screen.queryByText(/SIZE=12OZ/)).not.toBeInTheDocument();
    const plain = screen.getByText("CUP-PLAIN").closest("tr");
    // "—" ở cột Tuỳ chọn (và cột Lý do ngừng — quy cách đang xuất bản không có lý do)
    expect(plain && within(plain).getAllByText("—")).toHaveLength(2);

    await userEvent.setup().click(screen.getByText("CUP-12OZ"));
    const panel = await screen.findByRole("region", { name: PAGE });
    expect(await within(panel).findByText("Kích cỡ")).toBeInTheDocument();
    // An attribute the product no longer lists has no name to show: its value stands alone, never the code
    expect(within(panel).getByText("Trắng")).toBeInTheDocument();
    expect(within(panel).queryByText(/COLOR/)).not.toBeInTheDocument();
  });

  // Docs 01 §5.2 (chốt lại 2026-12-04, vòng đời mới): ngừng xuất bản từng quy cách cần quyền xuất bản sản phẩm.
  it("APPROVE: ngừng xuất bản qua dialog xác nhận rồi mới gọi /unpublication; quy cách mặc định không có Ngừng dùng", async () => {
    const user = userEvent.setup();
    const { post } = mockBe([
      PRODUCT_PERMISSIONS.read,
      PRODUCT_PERMISSIONS.approve,
      VARIANT_PERMISSIONS.update,
      VARIANT_PERMISSIONS.approve,
    ]);
    renderSection();
    await user.click(await screen.findByText("CUP-12OZ"));
    const panel = await screen.findByRole("region", { name: PAGE });
    expect(within(panel).queryByRole("button", { name: "Ngừng dùng" })).not.toBeInTheDocument();
    await user.click(within(panel).getByRole("button", { name: "Ngừng xuất bản" }));
    expect(post).not.toHaveBeenCalled();
    const confirm = await screen.findByRole("dialog", { name: "Ngừng xuất bản quy cách?" });
    await user.click(within(confirm).getByRole("button", { name: "Ngừng xuất bản" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`/products/${PRODUCT}/variants/v-1/unpublication`),
    );
  });

  it("sinh tổ hợp: nút chỉ hiện khi có quyền tạo quy cách (product-variants:CREATE), sản phẩm nhận thay đổi và đã có trục", async () => {
    mockBe([PRODUCT_PERMISSIONS.read, VARIANT_PERMISSIONS.create]);
    renderSection();
    expect(await screen.findByRole("button", { name: /Sinh tổ hợp quy cách/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Thêm quy cách/ })).toBeInTheDocument();
  });

  it("nút Sinh / Thêm quy cách nằm trên dòng tiêu đề mục Quy cách và mở đúng hộp thoại", async () => {
    const user = userEvent.setup();
    mockBe([PRODUCT_PERMISSIONS.read, VARIANT_PERMISSIONS.create]);
    renderSection();
    const title = await screen.findByRole("heading", { name: /^Quy cách \(1\)/ });
    const titleRow = title.parentElement;
    if (!titleRow) throw new Error("thiếu dòng tiêu đề mục Quy cách");
    expect(
      await within(titleRow).findByRole("button", { name: /Sinh tổ hợp quy cách/ }),
    ).toBeInTheDocument();
    await user.click(within(titleRow).getByRole("button", { name: /Thêm quy cách/ }));
    expect(await screen.findByRole("dialog", { name: "Thêm quy cách" })).toBeInTheDocument();
  });

  it("sản phẩm không nhận thay đổi (chờ duyệt / ngừng kinh doanh): không có nút thêm / sinh", async () => {
    mockBe([PRODUCT_PERMISSIONS.read, VARIANT_PERMISSIONS.create]);
    renderSection({ acceptsChanges: false });
    await screen.findByText("CUP-12OZ");
    expect(screen.queryByRole("button", { name: /Thêm quy cách/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sinh tổ hợp quy cách/ })).not.toBeInTheDocument();
  });

  it("panel nêu ngắn lý do khoá khi sản phẩm không nhận thay đổi, không còn nút Sửa / chuyển trạng thái", async () => {
    const user = userEvent.setup();
    mockBe([PRODUCT_PERMISSIONS.read, VARIANT_PERMISSIONS.update, VARIANT_PERMISSIONS.approve]);
    renderSection({ acceptsChanges: false });
    await user.click(await screen.findByText("CUP-12OZ"));
    const panel = await screen.findByRole("region", { name: PAGE });
    expect(within(panel).getByText(UI_LABELS.product.variants.lockedHint)).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: /Chỉnh sửa|Sửa/ })).not.toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Ngừng xuất bản" })).not.toBeInTheDocument();
  });

  it("sản phẩm nhận thay đổi: panel không có câu khoá", async () => {
    const user = userEvent.setup();
    mockBe([PRODUCT_PERMISSIONS.read, VARIANT_PERMISSIONS.update]);
    renderSection();
    await user.click(await screen.findByText("CUP-12OZ"));
    const panel = await screen.findByRole("region", { name: PAGE });
    expect(await within(panel).findByRole("button", { name: "Chỉnh sửa" })).toBeInTheDocument();
    expect(
      within(panel).queryByText(UI_LABELS.product.variants.lockedHint),
    ).not.toBeInTheDocument();
  });

  it("chỉ có quyền sửa nội dung sản phẩm (product-products:UPDATE) thì không có nút thêm / sinh quy cách", async () => {
    mockBe([PRODUCT_PERMISSIONS.read, PRODUCT_PERMISSIONS.update]);
    renderSection();
    await screen.findByText("CUP-12OZ");
    expect(screen.queryByRole("button", { name: /Thêm quy cách/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sinh tổ hợp quy cách/ })).not.toBeInTheDocument();
  });

  // BE `ProductVariantService.requireChangeable` / `SkuUnitService.editableSku`: mọi thao tác ghi biến thể
  // và đơn vị tính bị từ chối khi sản phẩm chờ duyệt / đã ngừng kinh doanh.
  it("sản phẩm chờ duyệt: ẩn Sửa quy cách, Tạm chặn, Sửa quy cách thùng; vẫn xem được thùng", async () => {
    mockBe([
      PRODUCT_PERMISSIONS.read,
      PRODUCT_PERMISSIONS.update,
      PRODUCT_PERMISSIONS.approve,
      VARIANT_PERMISSIONS.update,
      VARIANT_PERMISSIONS.approve,
      VARIANT_PERMISSIONS.create,
    ]);
    renderSection({ acceptsChanges: false });
    const { panel } = await openPanel();
    expect(await within(panel).findByText("CARTON")).toBeInTheDocument();
    for (const name of ["Chỉnh sửa", "Tạm chặn", "Ngừng dùng", C.edit]) {
      expect(within(panel).queryByRole("button", { name })).not.toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: /Thêm quy cách/ })).not.toBeInTheDocument();
  });

  it("panel không còn mục giá bán / thông tin mua hàng (BE đã bỏ hai route này)", async () => {
    const { get } = mockBe([PRODUCT_PERMISSIONS.read, PRODUCT_PERMISSIONS.update]);
    renderSection();
    const { panel } = await openPanel();
    await within(panel).findByText("CARTON");
    expect(within(panel).queryByText("Giá bán")).not.toBeInTheDocument();
    expect(within(panel).queryByText("Thông tin mua hàng")).not.toBeInTheDocument();
    const urls = get.mock.calls.map(([url]) => String(url));
    expect(urls.some((url) => url.endsWith("/base-price") || url.endsWith("/purchasing"))).toBe(
      false,
    );
  });
});

// Docs 01 §3 "Quy cách thùng" (BR-03): thùng = đơn vị quy đổi còn dùng, > 1 cái; BE `UomConversion.cartonOf`.
describe("Trang quy cách — logistics & quy cách thùng (BE uom-conversions)", () => {
  it("hiện đơn vị cơ sở và thùng: số cái / thùng, kích thước, thể tích, khối lượng, giao mặc định", async () => {
    mockBe([PRODUCT_PERMISSIONS.read]);
    renderSection();
    const { panel } = await openPanel();
    expect(await within(panel).findByText("CARTON")).toBeInTheDocument();
    expect(within(panel).getByText("EACH")).toBeInTheDocument();
    expect(within(panel).getByText(C.unitsValue("50", "EACH"))).toBeInTheDocument();
    expect(within(panel).getByText(C.sizeValue("40", "30", "25"))).toBeInTheDocument();
    expect(within(panel).getByText(C.volumeValue("0,030"))).toBeInTheDocument();
    expect(within(panel).getByText(C.weightValue("10,5"))).toBeInTheDocument();
    expect(within(panel).getByText(C.defaultShipping).nextElementSibling).toHaveTextContent(C.yes);
    expect(within(panel).queryByText(C.notMeasured)).not.toBeInTheDocument();
  });

  it("BE #491: quy cách gốc không có hồ sơ hàng tồn — kể cả có quyền kho, không có lối sang hồ sơ", async () => {
    mockBe(WAREHOUSE_MANAGER);
    renderSection();
    const { panel } = await openPanel();
    await within(panel).findByText("CARTON");
    for (const link of within(panel).queryAllByRole("link")) {
      expect(link.getAttribute("href") ?? "").not.toContain("/admin/inventory-items");
    }
  });

  it("BE #490: cờ cho phép xoay đọc từ quy cách", async () => {
    mockBe([PRODUCT_PERMISSIONS.read], [variant({ rotatable: false })]);
    renderSection();
    const { panel } = await openPanel();
    const term = await within(panel).findByText(UI_LABELS.product.variants.rotatable);
    expect(term.nextElementSibling).toHaveTextContent("Không");
  });

  it("sửa thùng: PUT đủ trường kèm version, giữ defaultPurchase, active=true", async () => {
    const { put } = mockBe([PRODUCT_PERMISSIONS.read, PRODUCT_PERMISSIONS.update]);
    renderSection();
    const { user, panel } = await openPanel();
    await user.click(await within(panel).findByRole("button", { name: C.edit }));
    const dialog = await screen.findByRole("dialog", { name: C.dialog.editTitle("CARTON") });
    const units = within(dialog).getByLabelText(new RegExp(C.dialog.unitsPerCarton));
    expect(units).toHaveValue("50");
    await user.clear(units);
    await user.type(units, "60");
    await user.click(within(dialog).getByRole("button", { name: C.dialog.submitEdit }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(`${UNITS_URL}/u-carton`, {
        unitOfMeasure: "CARTON",
        factor: 60,
        lengthCm: 40,
        widthCm: 30,
        heightCm: 25,
        weightKg: 10.5,
        defaultShipping: true,
        version: 3,
        defaultPurchase: false,
        active: true,
      }),
    );
  });

  it("chưa có thùng: báo thiếu quy cách, khai báo bằng POST (mặc định CARTON, giao mặc định)", async () => {
    const { post } = mockBe([PRODUCT_PERMISSIONS.read, PRODUCT_PERMISSIONS.update], undefined, [
      unit({ defaultShipping: true }),
    ]);
    renderSection();
    const { user, panel } = await openPanel();
    expect(await within(panel).findByText(C.none)).toBeInTheDocument();
    await user.click(within(panel).getByRole("button", { name: C.declare }));
    const dialog = await screen.findByRole("dialog", { name: C.dialog.createTitle });
    const submit = within(dialog).getByRole("button", { name: C.dialog.submitCreate });
    // 1 cái / thùng không phải quy cách thùng (BR-03, `cartonCandidate`: factor > 1)
    await user.type(within(dialog).getByLabelText(new RegExp(C.dialog.unitsPerCarton)), "1");
    expect(await within(dialog).findByText(C.validation.unitsPerCarton)).toBeInTheDocument();
    expect(submit).toBeDisabled();
    await user.type(within(dialog).getByLabelText(new RegExp(C.dialog.unitsPerCarton)), "000");
    await user.type(within(dialog).getByLabelText(C.dialog.lengthCm), "40.5");
    await user.click(submit);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(UNITS_URL, {
        unitOfMeasure: "CARTON",
        factor: 1000,
        lengthCm: 40.5,
        widthCm: null,
        heightCm: null,
        weightKg: null,
        defaultShipping: true,
        defaultPurchase: false,
      }),
    );
  });

  it("thùng thiếu kích thước / khối lượng: cảnh báo chưa in được nhãn giao", async () => {
    mockBe([PRODUCT_PERMISSIONS.read], undefined, [
      unit(),
      { ...CARTON, lengthCm: undefined, weightKg: undefined },
    ]);
    renderSection();
    const { panel } = await openPanel();
    expect(await within(panel).findByText(C.notMeasured)).toBeInTheDocument();
  });

  it("nhiều đơn vị đóng gói, không cái nào giao mặc định: không đoán thùng, cho sửa từng đơn vị", async () => {
    mockBe([PRODUCT_PERMISSIONS.read, PRODUCT_PERMISSIONS.update], undefined, [
      unit(),
      { ...CARTON, defaultShipping: false },
      { ...CARTON, id: "u-box", unitOfMeasure: "BOX", factor: 10, defaultShipping: false },
    ]);
    renderSection();
    const { panel } = await openPanel();
    expect(await within(panel).findByText(C.ambiguous)).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: C.editUnit("CARTON") })).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: C.editUnit("BOX") })).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: C.declare })).not.toBeInTheDocument();
  });

  it("lỗi tải: 403 báo không có quyền (không thử lại); lỗi máy chủ có nút Thử lại", async () => {
    mockBe([PRODUCT_PERMISSIONS.read], undefined, new ApiError(403, "FORBIDDEN", "no"));
    const first = renderSection();
    const { panel } = await openPanel();
    expect(await within(panel).findByText(C.error.forbidden)).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: C.retry })).not.toBeInTheDocument();
    first.unmount();
    vi.restoreAllMocks();

    mockBe([PRODUCT_PERMISSIONS.read], undefined, new ApiError(500, "INTERNAL_ERROR", "boom"));
    renderSection();
    const second = await openPanel();
    expect(await within(second.panel).findByText(C.error.loadFailed)).toBeInTheDocument();
    expect(within(second.panel).getByRole("button", { name: C.retry })).toBeInTheDocument();
  });
});
