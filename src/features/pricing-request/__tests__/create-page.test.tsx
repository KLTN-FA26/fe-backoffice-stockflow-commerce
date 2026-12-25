/** The create page started from the chat's quick quote: what Sales typed there is not asked again. */

import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES } from "@/constants";
import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";
import { mockApi, renderScreen } from "@/test/api-screen";

import { PricingRequestCreatePage } from "../components/form/PricingRequestCreatePage";

const address = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/admin/sales/pricing-requests/new",
  useSearchParams: () => new URLSearchParams(address.search),
}));

afterEach(() => vi.restoreAllMocks());

const line = (sku: string, cartons: number) => ({
  sku,
  designId: null,
  designName: null,
  productName: `Mẫu ${sku}`,
  unitsPerCarton: 1000,
  cartons,
  batchCartons: [cartons],
  moq: null,
  amendsOrderLineId: null,
});

function open(source: Parameters<typeof ADMIN_ROUTES.pricingRequests.create>[0]) {
  address.search = ADMIN_ROUTES.pricingRequests.create(source).split("?")[1] ?? "";
  const api = mockApi("SALES_STAFF", {
    get: {
      "/pricing-requests/prefill": () => ({
        source: "REORDER",
        customerId: "c-1",
        customerName: "Công ty Cà phê Sáng",
        batchCount: 1,
        deliveryDates: [],
        lines: [line("LY-12OZ", 10), line("LY-16OZ", 10)],
        warnings: [],
      }),
      "/customers/c-1": () => ({ id: "c-1", fullName: "Công ty Cà phê Sáng", status: "ACTIVE" }),
      "/customers/c-1/addresses": () => [],
      "/customer-skus": () => [],
    },
  });
  renderScreen(<PricingRequestCreatePage />, "SALES_STAFF");
  return api;
}

const cartonsOf = (sku: string) => screen.findByLabelText(`${F.col.cartons} ${sku}`);

describe("tạo yêu cầu xin giá từ 'Xin giá nhanh' của chat", () => {
  it("số thùng đã gõ nằm sẵn trong form, đúng dòng của nó", async () => {
    open({ customerId: "c-1", skus: ["LY-12OZ", "LY-16OZ"], cartons: [12, 30] });
    expect(await cartonsOf("LY-12OZ")).toHaveValue("12");
    expect(await cartonsOf("LY-16OZ")).toHaveValue("30");
  });

  it("số thùng không đi vào lời gọi gợi ý của máy chủ", async () => {
    const api = open({ customerId: "c-1", skus: ["LY-12OZ"], cartons: [12] });
    await cartonsOf("LY-12OZ");
    const call = api.get.mock.calls.find(([url]) => url === "/pricing-requests/prefill");
    const params = (call?.[1] as { params: URLSearchParams }).params;
    expect([...params.keys()].sort()).toEqual(["customerId", "skus"]);
  });

  it("mở không kèm số thùng: giữ số gợi ý của máy chủ", async () => {
    open({ customerId: "c-1", skus: ["LY-12OZ"] });
    expect(await cartonsOf("LY-12OZ")).toHaveValue("10");
  });
});
