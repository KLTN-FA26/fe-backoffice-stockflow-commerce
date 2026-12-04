import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { STORAGE_KEYS } from "@/constants";

import { installApi, renderApp } from "../../product-test-utils";
import { mergeVariantListConfig } from "./use-variant-list-columns";
import { VariantList } from "./VariantList";

const pushMock = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }));

const row = (sku: string, overrides: Record<string, unknown> = {}) => ({
  variantId: `v-${sku}`,
  sku,
  name: `Ly giấy ${sku}`,
  status: "PUBLISHED",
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
              parentId: null,
              code: "LY",
              name: "Ly",
              slug: "ly",
              path: "/LY",
              depth: 0,
              sortOrder: 0,
              active: true,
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
  localStorage.clear();
});

describe("VariantList — quy cách của mọi sản phẩm (plan 2026-12-02 §5.2.1)", () => {
  it("lists each variant with its product and category, and opens the variant's own page", async () => {
    setup();
    renderApp(<VariantList />);
    expect(await screen.findByText("LG-8")).toBeInTheDocument();
    expect(screen.getAllByText("Ly giấy 1 lớp")).toHaveLength(2);
    await userEvent.click(screen.getByText("LG-12"));
    expect(pushMock).toHaveBeenCalledWith("/admin/variants/v-LG-12");
  });

  it("sends the URL's filters and sort to the BE as its own parameters", async () => {
    const { get } = setup();
    renderApp(<VariantList />, {
      searchParams:
        "?vQ=giay&vSku=LG-1&vProduct=p-1&vCategory=c-ly&vStatus=PUBLISHED,DRAFT&vSort=sku,desc&vPage=2",
    });
    await screen.findByText("LG-8");
    const params = variantCalls(get).at(-1)!;
    expect(params.get("q")).toBe("giay");
    expect(params.get("sku")).toBe("LG-1");
    expect(params.get("productId")).toBe("p-1");
    expect(params.get("categoryId")).toBe("c-ly");
    expect(params.getAll("status")).toEqual(["PUBLISHED", "DRAFT"]);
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

  it("config bar like Products (A3): 'Bộ lọc' filters status and category on the BE", async () => {
    const user = userEvent.setup();
    const { get } = setup();
    renderApp(<VariantList />);
    await screen.findByText("LG-8");
    await user.click(screen.getByRole("button", { name: "Bộ lọc" }));
    const status = await screen.findByRole("region", { name: "Trạng thái" });
    await user.click(within(status).getByRole("option", { name: "Nháp" }));
    const category = screen.getByRole("region", { name: "Danh mục" });
    await user.click(within(category).getByRole("option", { name: "Ly" }));
    await waitFor(() => {
      const params = variantCalls(get).at(-1)!;
      expect(params.getAll("status")).toEqual(["DRAFT"]);
      expect(params.get("categoryId")).toBe("c-ly");
    });
  });

  it("'Ẩn hiện cột' hides a column, keeps the SKU, and a chip brings it back", async () => {
    const user = userEvent.setup();
    setup();
    renderApp(<VariantList />);
    await screen.findByText("LG-8");
    const header = () => screen.queryByRole("columnheader", { name: /Danh mục/ });
    expect(header()).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    expect(screen.getByRole("option", { name: "Mã SKU" })).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("option", { name: "Danh mục" }));
    expect(header()).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Xoá Cột hiển thị" }).parentElement,
    ).toHaveTextContent("4/5");
    expect(
      JSON.parse(localStorage.getItem(STORAGE_KEYS.adminVariantsConfig) ?? "{}"),
    ).toMatchObject({ visibleColumns: expect.not.arrayContaining(["category"]) });
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Xoá Cột hiển thị" }));
    expect(header()).toBeInTheDocument();
  });

  it("a saved config with an unknown column drops it and keeps the locked ones", () => {
    const fallback = { visibleColumns: [] as never[] };
    expect(
      mergeVariantListConfig({ visibleColumns: ["status", "gone" as never] }, fallback),
    ).toEqual({ visibleColumns: ["sku", "status", "actions"] });
    expect(mergeVariantListConfig({ visibleColumns: [] }, fallback)).toBe(fallback);
  });
});
