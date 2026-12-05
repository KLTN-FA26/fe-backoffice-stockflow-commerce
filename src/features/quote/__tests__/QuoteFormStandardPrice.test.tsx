/**
 * 13 BR-04 (sửa ngày 2026-11-26): dòng báo giá của SKU mà khách chưa có giá riêng gợi ý giá chuẩn của quy cách SKU được
 * làm từ đó — được để trống bậc giá (BE tự lấy giá chuẩn), như với giá riêng của khách.
 */
import { configure, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { QuoteCreate } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_DRAFT_PLATE_UNPRICED, SKU } from "../__fixtures__/quote-ds02";
import { pickProject, projectRoutes } from "./project-picker";

// The quote form now also loads the address book and warehouses (VC-7, VC-9); on a busy parallel run the default
// 5 s per test and 1 s per `findBy` are too short for the whole form to render.
vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 3_000 });

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(`customerId=${CUSTOMER_ID}`),
}));

afterEach(() => vi.restoreAllMocks());

const VARIANT = "LY-GIAY-DEMO-12OZ";

function setup() {
  const api = mockApi("SALES_STAFF", {
    post: { "/quotes": () => QUOTE_DRAFT_PLATE_UNPRICED },
    get: {
      ...projectRoutes(),
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      "/customer-skus": () => [
        {
          id: "v1",
          productId: "p1",
          sku: SKU,
          name: "Ly 12oz xanh",
          ownerCustomerId: CUSTOMER_ID,
          sourceSku: VARIANT,
          unitsPerCarton: 1000,
          status: "ACTIVE",
        },
      ],
      [`/catalog/customer-prices/${CUSTOMER_ID}/${SKU}`]: () => {
        throw apiError(404, "CUSTOMER_PRICE_NOT_FOUND");
      },
      [`/catalog/standard-prices/${VARIANT}`]: () => ({
        sku: VARIANT,
        moq: 10,
        tiers: [
          { minQuantity: 10, unitPrice: 1300 },
          { minQuantity: 50, unitPrice: 1150 },
        ],
        version: 0,
      }),
    },
  });
  renderScreen(<QuoteCreate />, "SALES_STAFF");
  return api;
}

describe("Quote form — giá chuẩn khi khách chưa có giá riêng", () => {
  it("gợi ý giá chuẩn của quy cách theo giá một thùng ở đúng số thùng của dòng (F3, F6)", async () => {
    const api = setup();
    const user = userEvent.setup();
    // One valid SKU: chosen already, shown as plain text (R6).
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    // Standard tier from 50 cartons: 1.150 ₫ a unit × 1.000 units.
    await user.click(
      await screen.findByRole("button", { name: /Gợi ý 1\.150\.000.*\(giá chuẩn\)/ }),
    );
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    const saves = () => api.post.mock.calls.filter(([url]) => url === "/quotes");
    await waitFor(() => expect(saves()).toHaveLength(1));
    const body = saves()[0]?.[1] as { lines: { cartonPrice?: number }[] };
    expect(body.lines[0]?.cartonPrice).toBe(1_150_000);
    expect(api.get.mock.calls.some(([url]) => url === `/catalog/standard-prices/${VARIANT}`)).toBe(
      true,
    );
  });

  it("VC-1 / VC-2 (sửa S02-5): phí vận chuyển không gõ tay — bằng phụ phí / thùng × số thùng; body gửi phụ phí, không gửi SHIPPING_FEE", async () => {
    const api = setup();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    // No typed shipping fee box any more.
    expect(screen.queryByText("Để trống nếu không thu phí vận chuyển.")).toBeNull();
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
    await user.type(screen.getByLabelText("Cước xe / thùng dòng 1"), "1000");
    expect(screen.getByText("Tổng phí vận chuyển").nextSibling).toHaveTextContent("60.000");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    const saves = () => api.post.mock.calls.filter(([url]) => url === "/quotes");
    await waitFor(() => expect(saves()).toHaveLength(1));
    const body = saves()[0]?.[1] as {
      fees: { kind: string }[];
      lines: { shippingSurchargePerCarton?: number }[];
    };
    expect(body.fees.some((entry) => entry.kind === "SHIPPING_FEE")).toBe(false);
    expect(body.lines[0]?.shippingSurchargePerCarton).toBe(1000);
  });

  it("S01-14: optional boxes say so, required ones keep the red star", async () => {
    setup();
    await screen.findByText("Ly 12oz xanh");
    expect(screen.getByLabelText(/^Giao trước ngày \(không bắt buộc\)/)).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: /^Điều khoản khác \(không bắt buộc\)/ }),
    ).toBeInTheDocument();
    // Owner 06/12/2026: what the box is for, in 1–3 words (the customer reads it on the portal and the PDF).
    expect(screen.getByText("Khách thấy, in PDF")).toBeVisible();
    expect(screen.getByLabelText(/^Hiệu lực đến hết ngày/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Hiệu lực đến hết ngày \(không bắt buộc\)/)).toBeNull();
  });
});
