import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { installApi, renderApp } from "../../product-test-utils";
import { VariantList } from "./VariantList";

const pushMock = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }));

const row = (sku: string, overrides: Record<string, unknown> = {}) => ({
  variantId: `v-${sku}`,
  sku,
  name: `Ly giấy ${sku}`,
  status: "ACTIVE",
  defaultVariant: false,
  productId: "p-1",
  productCode: "LG",
  productName: "Ly giấy 1 lớp",
  productStatus: "PUBLISHED",
  categoryName: "Ly",
  ...overrides,
});

const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 15,
  totalElements: items.length,
  totalPages: items.length ? 1 : 0,
  hasNext: false,
  hasPrevious: false,
});

function setup(items: unknown[] = [row("LG-8"), row("LG-12", { status: "DRAFT" })]) {
  return installApi({
    permissions: ["product-variants:READ", "product-products:READ"],
    get: (url) => {
      if (url === "/variants") return page(items);
      if (url === "/categories")
        return {
          items: [
            {
              categoryId: "c-ly",
              name: { vi: "Ly", en: "Cup" },
              parentId: null,
              level: 0,
              slug: "ly",
            },
          ],
          page: 0,
          size: 200,
          totalElements: 1,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        };
      return undefined;
    },
  });
}

const variantCalls = (get: ReturnType<typeof setup>["get"]) =>
  get.mock.calls
    .filter(([url]) => url === "/variants")
    .map(([, config]) => (config as { params: URLSearchParams }).params);

afterEach(() => {
  vi.restoreAllMocks();
  pushMock.mockReset();
});

describe("VariantList — quy cách của mọi sản phẩm (plan 2026-12-02 §5.2.1)", () => {
  it("lists each variant with its product and category, and opens the variant's own page", async () => {
    setup();
    renderApp(<VariantList />);
    expect(await screen.findByText("LG-8")).toBeInTheDocument();
    expect(screen.getAllByText("Ly giấy 1 lớp")).toHaveLength(2);
    await userEvent.click(screen.getByText("LG-12"));
    expect(pushMock).toHaveBeenCalledWith("/admin/products/p-1/variants/v-LG-12");
  });

  it("sends the URL's filters and sort to the BE as its own parameters", async () => {
    const { get } = setup();
    renderApp(<VariantList />, {
      searchParams:
        "?vQ=giay&vSku=LG-1&vProduct=p-1&vCategory=c-ly&vStatus=ACTIVE,DRAFT&vSort=sku,desc&vPage=2",
    });
    await screen.findByText("LG-8");
    const params = variantCalls(get).at(-1)!;
    expect(params.get("q")).toBe("giay");
    expect(params.get("sku")).toBe("LG-1");
    expect(params.get("productId")).toBe("p-1");
    expect(params.get("categoryId")).toBe("c-ly");
    expect(params.getAll("status")).toEqual(["ACTIVE", "DRAFT"]);
    expect(params.get("sort")).toBe("sku,desc");
    expect(params.get("page")).toBe("1");
  });

  it("tells an empty catalogue apart from a filter that matches nothing", async () => {
    setup([]);
    const { unmount } = renderApp(<VariantList />);
    expect(await screen.findByText("Chưa có quy cách")).toBeInTheDocument();
    unmount();

    renderApp(<VariantList />, { searchParams: "?vSku=ZZZ" });
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    await waitFor(() => expect(screen.getByText("Chưa có quy cách")).toBeInTheDocument());
  });
});
