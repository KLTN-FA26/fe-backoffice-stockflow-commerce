import { configure, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";
import { QuoteCreate } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_DRAFT_PLATE_UNPRICED, SKU } from "../__fixtures__/quote-ds02";
import { ADDRESS_ID, BUDGET_PRICED, WAREHOUSE_ID } from "../__fixtures__/quote-freight";
import { projectRoutes } from "./project-picker";
import type { PermissionCode } from "@/lib/auth";

// The quote form now also loads the address book and warehouses (VC-7, VC-9); on a busy parallel run the default
// 5 s per test and 1 s per `findBy` are too short for the whole form to render.
vi.setConfig({ testTimeout: 20_000 });

configure({ asyncUtilTimeout: 3_000 });

export const replace = vi.fn();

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

/** Kho A has no point on the map (saved before suggestions): "Chưa ghim" (18 BR-13). */
export const BOOK = [
  {
    addressId: ADDRESS_ID,
    type: "SHIPPING",
    recipientName: "Kho A",
    phone: "0900000000",
    line1: "12 Nguyễn Huệ",
    wardCode: "26734",
    wardName: "Phường Bến Nghé",
    provinceCode: "79",
    provinceName: "Thành phố Hồ Chí Minh",
    postalCode: "700000",
    defaultAddress: true,
    version: 3,
  },
];

export const NEW_ID = "a0000000-0000-4000-8000-0000000000ff";

export function renderCreate(extra: readonly PermissionCode[] = []) {
  const api = mockApi(
    "SALES_STAFF",
    {
      post: {
        "/quotes": () => QUOTE_DRAFT_PLATE_UNPRICED,
        // ADR-0021: the line's price check (asked with a blank price too); no band in these screens
        "/quotes/price-check": () => ({
          customerId: CUSTOMER_ID,
          needsApproval: false,
          ready: true,
          tiers: [],
        }),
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
      put: {
        // "Ghim ngay": the book entry again, with its point.
        [`/customers/${CUSTOMER_ID}/addresses/${ADDRESS_ID}`]: (_p, body) => ({
          ...(body as object),
          addressId: ADDRESS_ID,
          customerId: CUSTOMER_ID,
          version: 4,
        }),
      },
      get: {
        ...projectRoutes(),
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

export const saves = (api: ReturnType<typeof mockApi>) =>
  api.post.mock.calls.filter(([url]) => url === "/quotes");

export const lastSave = (api: ReturnType<typeof mockApi>) =>
  saves(api).at(-1)?.[1] as Record<string, unknown> & { lines: Record<string, unknown>[] };

/** Opens an `OptionCombobox` (shared) by its arrow button and picks an option. */
export async function pick(name: string, option: RegExp) {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: `Mở danh sách ${name}` }));
  await user.click(await screen.findByRole("option", { name: option }));
}
