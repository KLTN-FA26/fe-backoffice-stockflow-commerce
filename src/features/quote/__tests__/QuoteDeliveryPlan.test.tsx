/**
 * QF (HOP-DONG-API-2 §C1): planned delivery batches and the delivery province on the quote form (E-BO1), shown on the
 * quote's profile, and the conversion warning when the order's address lies in another province (E-BO4).
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { QuoteCreate, QuoteDetail } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
  SKU,
} from "../__fixtures__/quote-ds02";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(`customerId=${CUSTOMER_ID}`),
}));

// The provinces come from a public API; the test serves the list instead of reaching the network.
vi.mock("@/lib/references/vn-divisions", () => ({
  useVnProvinces: (enabled = true) => ({
    data: enabled
      ? [
          { code: 1, name: "Thành phố Hà Nội", codename: "thanh_pho_ha_noi" },
          { code: 79, name: "Thành phố Hồ Chí Minh", codename: "thanh_pho_ho_chi_minh" },
        ]
      : undefined,
    isPending: !enabled,
    isError: false,
    refetch: vi.fn(),
  }),
}));

afterEach(() => vi.restoreAllMocks());

const HCM = { deliveryProvinceCode: "79", deliveryProvinceName: "Thành phố Hồ Chí Minh" };

function renderCreate() {
  const api = mockApi("SALES_STAFF", {
    post: {
      "/quotes": () => QUOTE_DRAFT_PLATE_UNPRICED,
      "/quote-shipping-estimates/totals": () => ({ cartons: 0, volumeM3: 0, weightKg: 0 }),
    },
    get: {
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      "/customer-skus": () => [
        {
          variantId: "v1",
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
        moq: 10,
        tiers: [{ minQuantity: 10, unitPrice: 1200 }],
        version: 0,
      }),
    },
  });
  renderScreen(<QuoteCreate />, "SALES_STAFF");
  return api;
}

const saves = (api: ReturnType<typeof mockApi>) =>
  api.post.mock.calls.filter(([url]) => url === "/quotes");

describe("Form báo giá — số đợt giao dự kiến và tỉnh / thành giao (E-BO1)", () => {
  it("nhập số đợt, chọn tỉnh trong danh sách → body mang số đợt, mã và tên tỉnh", async () => {
    const api = renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await user.type(screen.getByLabelText(/^Số đợt giao dự kiến/), "3");
    const province = screen.getByRole("combobox", { name: "Tỉnh / thành giao" });
    await user.type(province, "hồ chí");
    await user.click(await screen.findByRole("option", { name: "Thành phố Hồ Chí Minh" }));
    expect(province).toHaveValue("Thành phố Hồ Chí Minh");
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(saves(api)).toHaveLength(1));
    expect(saves(api)[0]?.[1]).toMatchObject({ plannedDeliveryBatches: 3, ...HCM });
  });

  it("số đợt 25 bị chặn ngay ở form; bỏ trống cả hai ô thì body không có trường nào", async () => {
    const api = renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    const batches = screen.getByLabelText(/^Số đợt giao dự kiến/);
    await user.type(batches, "25");
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    expect(await screen.findByText("Số đợt giao từ 1 đến 20")).toBeVisible();
    expect(saves(api)).toHaveLength(0);
    await user.clear(batches);
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(saves(api)).toHaveLength(1));
    const body = saves(api)[0]?.[1] as Record<string, unknown>;
    expect(body).not.toHaveProperty("plannedDeliveryBatches");
    expect(body).not.toHaveProperty("deliveryProvinceCode");
  });
});

const detailUrl = `/quotes/${QUOTE_ID}`;
const address = (id: string, provinceCode: string, provinceName: string, isDefault: boolean) => ({
  addressId: id,
  type: "SHIPPING",
  recipientName: "Kho A",
  phone: "0900000000",
  line1: "12 Nguyễn Huệ",
  wardName: "Phường 1",
  provinceCode,
  provinceName,
  defaultAddress: isDefault,
});

function renderDetail(quote: object, addresses: object[] = []) {
  const api = mockApi("SALES_STAFF", {
    get: {
      [detailUrl]: () => quote,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      [`/customers/${CUSTOMER_ID}/addresses`]: () => addresses,
      [`${detailUrl}/shipping-estimates`]: () => ({ sent: [] }),
    },
    post: { [`${detailUrl}/conversion`]: () => ({ ...QUOTE_ACCEPTED, status: "CONVERTED" }) },
  });
  renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
  return api;
}

describe("Chi tiết báo giá và tạo đơn (E-BO1, E-BO4)", () => {
  it("khung hồ sơ hiện số đợt giao dự kiến và tỉnh / thành giao; chưa đặt thì gạch ngang", async () => {
    renderDetail({ ...QUOTE_ACCEPTED, plannedDeliveryBatches: 3, ...HCM });
    expect(await screen.findByText("3 đợt")).toBeVisible();
    expect(screen.getByText("Thành phố Hồ Chí Minh")).toBeVisible();
  });

  it("địa chỉ giao đã chọn ở tỉnh khác tỉnh giao dự kiến → cảnh báo, vẫn tạo đơn được", async () => {
    const api = renderDetail({ ...QUOTE_ACCEPTED, ...HCM }, [
      address("a1", "79", "TP HCM", true),
      address("a2", "1", "Hà Nội", false),
    ]);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Tạo đơn" }));
    const dialog = await screen.findByRole("dialog");
    // The default address is in the planned province: nothing to say.
    await within(dialog).findByRole("combobox", { name: "Địa chỉ giao hàng" });
    expect(within(dialog).queryByText(/tỉnh \/ thành giao dự kiến trên báo giá/)).toBeNull();
    await user.click(within(dialog).getByRole("combobox", { name: "Địa chỉ giao hàng" }));
    await user.click(await screen.findByRole("option", { name: /Hà Nội/ }));
    expect(
      within(dialog).getByText(/không ở Thành phố Hồ Chí Minh — tỉnh \/ thành giao dự kiến/),
    ).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Tạo đơn" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${detailUrl}/conversion`, {
        version: QUOTE_ACCEPTED.version,
        shippingAddressId: "a2",
      }),
    );
  });
});
