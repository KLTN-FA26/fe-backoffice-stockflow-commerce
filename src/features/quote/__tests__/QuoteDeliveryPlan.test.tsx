/**
 * The delivery plan of the quote form (HOP-DONG-API shipping-fee-2026-12-01 §1.2, §1.7; VC-7, VC-9, VC-10): the delivery
 * address chosen from the customer's book or added there (typed by hand, `customer-addresses:CREATE`; decision
 * 02/12/2026: no Goong suggestion, no map point), the origin warehouse, the batches and the cartons of each line per batch (even split by default), and what the save sends.
 */
import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { QuoteCreate } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_DRAFT_PLATE_UNPRICED, SKU } from "../__fixtures__/quote-ds02";
import { ADDRESS_ID, WAREHOUSE_ID } from "../__fixtures__/quote-freight";

import type { PermissionCode } from "@/lib/auth";

// The quote form now also loads the address book and warehouses (VC-7, VC-9); on a busy parallel run the default
// 5 s per test and 1 s per `findBy` are too short for the whole form to render.
vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 3_000 });

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  useSearchParams: () => new URLSearchParams(`customerId=${CUSTOMER_ID}`),
}));

// Provinces and wards come from a public API; the test serves them instead of reaching the network.
vi.mock("@/lib/references/vn-divisions", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/references/vn-divisions")>();
  const provinces = [
    { code: 1, name: "Thành phố Hà Nội", codename: "thanh_pho_ha_noi" },
    { code: 79, name: "Thành phố Hồ Chí Minh", codename: "thanh_pho_ho_chi_minh" },
  ];
  const wards = [{ code: 26734, name: "Phường Sài Gòn", codename: "phuong_sai_gon" }];
  return {
    ...actual,
    useVnProvinces: (enabled = true) => ({
      data: enabled ? provinces : undefined,
      isPending: !enabled,
      isError: false,
      refetch: vi.fn(),
    }),
    useVnWards: (code: number | null) => ({
      data: code === 79 ? wards : undefined,
      isPending: code !== 79,
      isError: false,
      refetch: vi.fn(),
    }),
    fetchVnWards: async () => wards,
    vnDivisionKeys: { wards: (code: number) => ["vn-divisions", "wards", code] },
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  replace.mockReset();
});

const BOOK = [
  {
    addressId: ADDRESS_ID,
    type: "SHIPPING",
    recipientName: "Kho A",
    phone: "0900000000",
    line1: "12 Nguyễn Huệ",
    wardName: "Phường Bến Nghé",
    provinceCode: "79",
    provinceName: "Thành phố Hồ Chí Minh",
    defaultAddress: true,
  },
];
const NEW_ID = "a0000000-0000-4000-8000-0000000000ff";

function renderCreate(extra: readonly PermissionCode[] = []) {
  const api = mockApi(
    "SALES_STAFF",
    {
      post: {
        "/quotes": () => QUOTE_DRAFT_PLATE_UNPRICED,
        [`/customers/${CUSTOMER_ID}/addresses`]: (_p, body) => ({
          ...(body as object),
          addressId: NEW_ID,
          customerId: CUSTOMER_ID,
          version: 0,
        }),
      },
      get: {
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        [`/customers/${CUSTOMER_ID}/addresses`]: () => BOOK,
        "/warehouses": () =>
          bePage([{ id: WAREHOUSE_ID, prefix: "HCM", name: "Kho Hồ Chí Minh", status: "ACTIVE" }]),
        "/customer-skus": () => [
          {
            id: "v1",
            productId: "p1",
            sku: SKU,
            name: "Ly 12oz xanh",
            ownerCustomerId: CUSTOMER_ID,
            status: "ACTIVE",
          },
        ],
        [`/catalog/customer-prices/${CUSTOMER_ID}/${SKU}`]: () => ({
          customerId: CUSTOMER_ID,
          sku: SKU,
          measure: "CARTON",
          moq: 1,
          tiers: [{ minQuantity: 1, unitPrice: 1200 }],
          version: 0,
        }),
      },
    },
    { extra },
  );
  renderScreen(<QuoteCreate />, "SALES_STAFF");
  return api;
}

const saves = (api: ReturnType<typeof mockApi>) =>
  api.post.mock.calls.filter(([url]) => url === "/quotes");
const lastSave = (api: ReturnType<typeof mockApi>) =>
  saves(api).at(-1)?.[1] as Record<string, unknown> & { lines: Record<string, unknown>[] };

/** Opens an `OptionCombobox` (shared) by its arrow button and picks an option. */
async function pick(name: string, option: RegExp) {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: `Mở danh sách ${name}` }));
  await user.click(await screen.findByRole("option", { name: option }));
}

describe("Địa chỉ giao và kho dự kiến xuất (VC-7, VC-9)", () => {
  it("chọn địa chỉ trong sổ → tỉnh lấy theo địa chỉ, ô tỉnh ẩn; chọn kho → body mang cả hai", async () => {
    const api = renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    expect(screen.getByRole("combobox", { name: "Tỉnh / thành giao" })).toBeVisible();
    await pick("Địa chỉ giao", /Kho A/);
    expect(screen.getByRole("combobox", { name: "Địa chỉ giao" })).toHaveValue(
      "Kho A, 12 Nguyễn Huệ, Phường Bến Nghé, Thành phố Hồ Chí Minh",
    );
    expect(screen.queryByRole("combobox", { name: "Tỉnh / thành giao" })).toBeNull();
    await pick("Kho dự kiến xuất", /Kho Hồ Chí Minh/);
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(saves(api)).toHaveLength(1));
    expect(lastSave(api)).toMatchObject({
      deliveryAddressId: ADDRESS_ID,
      originWarehouseId: WAREHOUSE_ID,
      deliveryProvinceCode: "79",
      deliveryProvinceName: "Thành phố Hồ Chí Minh",
      plannedDeliveryBatches: 1,
    });
  });

  it("không có customer-addresses:CREATE → không có nút 'Thêm địa chỉ mới'", async () => {
    renderCreate();
    await screen.findByText("Ly 12oz xanh");
    expect(screen.queryByRole("button", { name: "Thêm địa chỉ mới" })).toBeNull();
  });

  it("thêm địa chỉ mới: gõ tay đường, chọn tỉnh / phường, lưu vào sổ (SHIPPING, không mặc định, không toạ độ) rồi chọn ngay", async () => {
    const api = renderCreate(["customer-addresses:CREATE"]);
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await user.click(screen.getByRole("button", { name: "Thêm địa chỉ mới" }));
    const dialog = await screen.findByRole("dialog");
    // Realtime validation: nothing to save until the address is complete.
    expect(within(dialog).getByRole("button", { name: "Lưu và chọn" })).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/^Người nhận/), "Chị Lan");
    await user.type(within(dialog).getByLabelText(/^Số điện thoại/), "0912345678");
    await user.type(
      within(dialog).getByRole("textbox", { name: /^Số nhà, tên đường/ }),
      "1 Lê Duẩn",
    );
    await user.click(within(dialog).getByRole("button", { name: "Mở danh sách Tỉnh / thành" }));
    await user.click(await screen.findByRole("option", { name: /Hồ Chí Minh/ }));
    await user.click(within(dialog).getByRole("button", { name: "Mở danh sách Phường / xã" }));
    await user.click(await screen.findByRole("option", { name: /Phường Sài Gòn/ }));
    await waitFor(() =>
      expect(within(dialog).getByRole("combobox", { name: "Phường / xã" })).toHaveValue(
        "Phường Sài Gòn",
      ),
    );
    await user.click(within(dialog).getByRole("button", { name: "Lưu và chọn" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`/customers/${CUSTOMER_ID}/addresses`, {
        type: "SHIPPING",
        recipientName: "Chị Lan",
        phone: "0912345678",
        line1: "1 Lê Duẩn",
        wardCode: "26734",
        wardName: "Phường Sài Gòn",
        provinceCode: "79",
        provinceName: "Thành phố Hồ Chí Minh",
        countryCode: "VN",
        defaultAddress: false,
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // Saving the address never submits the quote.
    expect(saves(api)).toHaveLength(0);
    expect(screen.getByRole("combobox", { name: "Địa chỉ giao" })).toHaveValue(
      "Chị Lan, 1 Lê Duẩn, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    );
  });
});

describe("Số thùng từng đợt (VC-10, 14 BR-33 sửa 2026-12-01)", () => {
  it("3 đợt, 7 thùng → chia đều 3 · 2 · 2; sửa ô lệch tổng → báo ngay và chặn lưu; 'Chia đều' trả lại", async () => {
    const api = renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await user.type(screen.getByLabelText(/Số thùng/), "7");
    const batches = screen.getByLabelText(/^Số đợt giao dự kiến/);
    await user.clear(batches);
    await user.type(batches, "3");
    const grid = await screen.findByRole("table", { name: "Số thùng từng đợt" });
    const cell = (n: number) => within(grid).getByLabelText(`Số thùng dòng 1, đợt ${n}`);
    expect(cell(1)).toHaveValue("3");
    expect(cell(2)).toHaveValue("2");
    expect(cell(3)).toHaveValue("2");
    await user.clear(cell(1));
    await user.type(cell(1), "5");
    expect(
      within(grid).getByText("Tổng thùng các đợt là 9, không bằng 7 thùng của dòng"),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    expect(saves(api)).toHaveLength(0);
    await user.click(within(grid).getByRole("button", { name: "Chia đều dòng 1" }));
    expect(cell(1)).toHaveValue("3");
    await user.clear(cell(1));
    await user.type(cell(1), "4");
    await user.clear(cell(3));
    await user.type(cell(3), "1");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(saves(api)).toHaveLength(1));
    expect(lastSave(api).plannedDeliveryBatches).toBe(3);
    expect(lastSave(api).lines[0]?.batchCartons).toEqual([4, 2, 1]);
  });

  it("đợt không có thùng nào (2 thùng / 3 đợt) → nêu đợt trống", async () => {
    renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await user.type(screen.getByLabelText(/Số thùng/), "2");
    const batches = screen.getByLabelText(/^Số đợt giao dự kiến/);
    await user.clear(batches);
    await user.type(batches, "3");
    expect(
      await screen.findByText(
        "Đợt 3 không có thùng nào — giảm số đợt hoặc chuyển thùng sang đợt đó",
      ),
    ).toBeVisible();
  });
});

describe("Phụ phí vận chuyển / thùng gõ tay (VC-2, không còn ước tính ngân sách)", () => {
  it("không có nút ước tính / gợi ý; gõ phụ phí → lưu nháp gửi phụ phí từng dòng và mở trang báo giá", async () => {
    const api = renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    expect(screen.queryByRole("button", { name: "Ước tính ngân sách" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Dùng gợi ý" })).toBeNull();
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    await user.type(screen.getByLabelText("Phụ phí vận chuyển / thùng dòng 1"), "7334");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(lastSave(api).lines[0]?.shippingSurchargePerCarton).toBe(7334);
    expect(api.post.mock.calls.some(([url]) => String(url).includes("shipping-estimates"))).toBe(
      false,
    );
  });
});
