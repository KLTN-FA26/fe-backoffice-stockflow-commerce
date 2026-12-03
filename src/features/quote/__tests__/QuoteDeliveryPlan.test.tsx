/**
 * The delivery plan of the quote form (HOP-DONG-API shipping-fee-2026-12-01 §1.2, §1.7; VC-7, VC-9, VC-10): the delivery
 * address chosen from the customer's book or added there (Goong suggestions, `customer-addresses:CREATE`), the origin
 * warehouse, the batches and the cartons of each line per batch (even split by default), and what the save sends.
 */
import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { QuoteCreate } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_DRAFT_PLATE_UNPRICED, SKU } from "../__fixtures__/quote-ds02";
import { ADDRESS_ID, BUDGET_PRICED, WAREHOUSE_ID } from "../__fixtures__/quote-freight";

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
        // The BE stores (and names) the quote only when the request names one.
        "/quote-shipping-estimates/budget": (_p, body) => ({
          ...BUDGET_PRICED,
          quoteId: (body as { quoteId?: string }).quoteId,
        }),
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
        "/geo/address-suggestions": () => [
          { placeId: "p-1", description: "1 Lê Duẩn, Phường Sài Gòn, Thành phố Hồ Chí Minh" },
        ],
        "/geo/address-suggestions/place": () => ({
          lat: 10.78,
          lng: 106.7,
          provinceName: "Thành phố Hồ Chí Minh",
          wardName: "Phường Sài Gòn",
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
    // F3: a line needs its carton price before it saves.
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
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

  it("thêm địa chỉ mới: gợi ý Goong điền phường / tỉnh và toạ độ, lưu vào sổ (SHIPPING, không mặc định) rồi chọn ngay", async () => {
    const api = renderCreate(["customer-addresses:CREATE", "address-suggestions:READ"]);
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await user.click(screen.getByRole("button", { name: "Thêm địa chỉ mới" }));
    const dialog = await screen.findByRole("dialog");
    // Realtime validation: nothing to save until the address is complete.
    expect(within(dialog).getByRole("button", { name: "Lưu và chọn" })).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/^Người nhận/), "Chị Lan");
    await user.type(within(dialog).getByLabelText(/^Số điện thoại/), "0912345678");
    await user.type(within(dialog).getByRole("combobox", { name: "Số nhà, tên đường" }), "1 Lê");
    await user.click(await screen.findByRole("option", { name: /1 Lê Duẩn/ }));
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
        // The ward and province matched into their fields are not repeated in the street.
        line1: "1 Lê Duẩn",
        wardCode: "26734",
        wardName: "Phường Sài Gòn",
        provinceCode: "79",
        provinceName: "Thành phố Hồ Chí Minh",
        countryCode: "VN",
        defaultAddress: false,
        latitude: 10.78,
        longitude: 106.7,
        geoSource: "GOONG",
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
    // F3: a line needs its carton price before it saves.
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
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
    // F3: a line needs its carton price before it saves.
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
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

describe("Lưu nháp giữ luôn ước tính đã chạy (HOP-DONG-API §1.8): Sale không phải ước tính hai lần", () => {
  const budgets = (api: ReturnType<typeof mockApi>) =>
    api.post.mock.calls
      .filter(([url]) => url === "/quote-shipping-estimates/budget")
      .map(([, body]) => body as Record<string, unknown>);

  async function fillAndEstimate() {
    const api = renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pick("Địa chỉ giao", /Kho A/);
    await pick("Kho dự kiến xuất", /Kho Hồ Chí Minh/);
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    // F3: a line needs its carton price before it saves.
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
    await user.click(screen.getByRole("button", { name: "Ước tính ngân sách" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Phụ phí vận chuyển / thùng dòng 1")).toHaveValue("7.334"),
    );
    return { api, user };
  }

  it("đầu vào không đổi → sau khi lưu, gọi lại /budget với quoteId của báo giá mới rồi mới mở trang báo giá", async () => {
    const { api, user } = await fillAndEstimate();
    expect(budgets(api)).toHaveLength(1);
    expect(budgets(api)[0]).not.toHaveProperty("quoteId");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(budgets(api)).toHaveLength(2);
    expect(budgets(api)[1]).toEqual({ ...budgets(api)[0], quoteId: QUOTE_DRAFT_PLATE_UNPRICED.id });
    // The second call ran before the detail page opened.
    const order = api.post.mock.invocationCallOrder.at(-1) ?? 0;
    expect(order).toBeLessThan(replace.mock.invocationCallOrder[0] ?? 0);
  });

  it("đổi số thùng sau khi ước tính → lưu không gọi lại /budget (trang báo giá sẽ nhắc ước tính lại)", async () => {
    const { api, user } = await fillAndEstimate();
    await user.clear(screen.getByLabelText(/Số thùng/));
    await user.type(screen.getByLabelText(/Số thùng/), "80");
    // F3: a line needs its carton price before it saves.
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(budgets(api)).toHaveLength(1);
  });
});
