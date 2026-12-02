import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCT_PERMISSIONS } from "@/constants";

import { installApi, renderApp } from "../product-test-utils";
import { ProductList } from "./ProductList";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

afterEach(() => vi.restoreAllMocks());

const product = {
  productId: "11111111-1111-4111-8111-111111111111",
  code: "CHAIR-01",
  name: "Ghế gỗ",
  slug: null,
  brandId: null,
  brandName: "",
  categoryId: null,
  shortDescription: null,
  description: null,
  taxClass: "STANDARD",
  kind: "CUSTOMIZABLE",
  status: "DRAFT",
  version: 1,
  createdAt: "2026-01-01T00:00:00Z",
  createdBy: "system",
  submittedBy: null,
  submittedAt: null,
  approvedBy: null,
  approvedAt: null,
  rejectionReason: null,
  publishedAt: null,
  discontinuedAt: null,
};

const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 15,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

function setup() {
  return installApi({
    permissions: [PRODUCT_PERMISSIONS.read],
    get: (url) => {
      if (url === "/products") return page([product]);
      if (url === "/brands" || url === "/categories") return page([]);
      return undefined;
    },
  });
}

/** Query-string của mọi lần gọi `GET /products`. */
const productCalls = (get: ReturnType<typeof setup>["get"]) =>
  get.mock.calls
    .filter(([url]) => url === "/products")
    .map(([, config]) => (config as { params: URLSearchParams }).params);

const header = (name: string) => screen.getByRole("button", { name });
/** Mũi tên "đang sắp xếp" (lên / xuống); cột chưa sắp chỉ có icon mờ `ChevronsUpDown`. */
const arrow = (name: string) => {
  const root = header(name);
  return root.querySelector(".lucide-chevron-up")
    ? "asc"
    : root.querySelector(".lucide-chevron-down")
      ? "desc"
      : null;
};

describe("ProductList — sắp xếp phía server (thứ tự mặc định do BE)", () => {
  it("mặc định: không gửi sort và không cột nào hiện mũi tên đang sắp", async () => {
    const { get } = setup();
    renderApp(<ProductList />);
    expect(await screen.findByText("CHAIR-01")).toBeInTheDocument();

    const calls = productCalls(get);
    expect(calls.length).toBeGreaterThan(0);
    for (const params of calls) expect(params.has("sort")).toBe(false);
    for (const name of ["Mã SP", "Tên sản phẩm", "Trạng thái"]) expect(arrow(name)).toBeNull();
  });

  it("bấm cột: gửi sort của cột đó, hiện mũi tên; bấm lại đảo chiều", async () => {
    const { get } = setup();
    const user = userEvent.setup();
    renderApp(<ProductList />);
    await screen.findByText("CHAIR-01");

    await user.click(header("Mã SP"));
    await waitFor(() => expect(productCalls(get).at(-1)?.get("sort")).toBe("code,asc"));
    expect(arrow("Mã SP")).toBe("asc");
    expect(arrow("Tên sản phẩm")).toBeNull();

    await user.click(header("Mã SP"));
    await waitFor(() => expect(productCalls(get).at(-1)?.get("sort")).toBe("code,desc"));
    expect(arrow("Mã SP")).toBe("desc");

    await user.click(header("Tên sản phẩm"));
    await waitFor(() => expect(productCalls(get).at(-1)?.get("sort")).toBe("name,asc"));
    expect(arrow("Mã SP")).toBeNull();
    expect(arrow("Tên sản phẩm")).toBe("asc");
  });

  it("sort nằm trên URL: mở link có productSort thì áp đúng cột và chiều", async () => {
    const { get } = setup();
    renderApp(<ProductList />, { searchParams: "productSort=name,desc" });
    await screen.findByText("CHAIR-01");
    expect(productCalls(get).every((params) => params.get("sort") === "name,desc")).toBe(true);
    expect(arrow("Tên sản phẩm")).toBe("desc");
    expect(arrow("Mã SP")).toBeNull();
  });

  it("URL có sort lạ thì coi như chưa sắp: không gửi sort", async () => {
    const { get } = setup();
    renderApp(<ProductList />, { searchParams: "productSort=basePrice,desc" });
    await screen.findByText("CHAIR-01");
    for (const params of productCalls(get)) expect(params.has("sort")).toBe(false);
    expect(arrow("Mã SP")).toBeNull();
  });

  it("chỉ có sort (không lọc gì khác): 'Đặt lại' vẫn bật, bấm xoá sort và mũi tên", async () => {
    const { get } = setup();
    const user = userEvent.setup();
    renderApp(<ProductList />, { searchParams: "productSort=name,desc" });
    await screen.findByText("CHAIR-01");
    expect(arrow("Tên sản phẩm")).toBe("desc");

    const reset = screen.getByRole("button", { name: /Đặt lại/ });
    expect(reset).toBeEnabled();
    await user.click(reset);
    await waitFor(() => expect(productCalls(get).at(-1)?.has("sort")).toBe(false));
    expect(arrow("Tên sản phẩm")).toBeNull();
  });
});
