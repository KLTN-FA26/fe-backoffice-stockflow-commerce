/**
 * Trang chi tiết SKU khách (docs 01 §4.8, chốt lại 2026-12-28; BE `GET /customer-skus/{id}`): hồ sơ, việc theo trạng
 * thái × vai, tab theo quyền — tab không có quyền thì không có và không gửi request nào của nó.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { PointerEventsCheckLevel } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { ROLES, SKU_ID, skuItem, SNAPSHOT_ID } from "@/features/customer-sku/__tests__/fixtures";
import { installApi, renderApp } from "@/features/product/product-test-utils";

import { CustomerSkuDetailWithTabs } from "./CustomerSkuDetailWithTabs";

vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn() }),
}));

afterEach(() => vi.restoreAllMocks());

const PRINT = {
  methodCode: "OFFSET",
  methodName: "In offset",
  layout: "WRAP",
  modelKind: "CUP",
  colourCount: 4,
  plateCount: 4,
};
const COST = ["sales-cost-sheets:READ", "sales-cost-sheets:VIEW_PAGE"];
const HISTORY = ["sales-customer-history:READ"];

function setup({
  item = {} as Record<string, unknown>,
  permissions = ROLES.salesManager as readonly string[],
  searchParams = "",
  missing = false,
  get = undefined as ((url: string) => unknown) | undefined,
} = {}) {
  const spies = installApi({
    permissions,
    get: (url) => {
      if (url !== `/customer-skus/${SKU_ID}`) return get?.(url);
      if (missing) throw new ApiError(404, "CUSTOMER_SKU_NOT_FOUND", "x");
      return skuItem(item);
    },
    post: () => null,
  });
  renderApp(<CustomerSkuDetailWithTabs id={SKU_ID} />, { searchParams });
  const user = userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never });
  const asked = () => spies.get.mock.calls.map(([url]) => url);
  return { user, asked, ...spies };
}

const heading = () => screen.findByRole("heading", { name: "Ly 12 oz logo xanh" });

describe("hồ sơ", () => {
  it("tên, SKU, khách, sản phẩm, quy cách gốc, cái mỗi thùng, thuế; không hiện id", async () => {
    setup();
    await heading();
    const facts = within(screen.getByRole("region", { name: "Hồ sơ SKU khách" }));
    for (const text of ["Khách hàng demo", "Ly giấy 2 lớp", "LY-12OZ", "1.000", "21/12/2026", "8%"])
      expect(facts.getByText(text)).toBeInTheDocument();
    expect(screen.getByText("LY-12OZ-XANH")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(SKU_ID);
  });

  it("quy cách gốc chưa khai thùng, chưa khai thuế → nói rõ", async () => {
    setup({ item: { unitsPerCarton: null, taxRate: null } });
    await heading();
    expect(screen.getByText("Quy cách gốc chưa khai thùng")).toBeInTheDocument();
    expect(screen.getByText("Chưa khai nhóm thuế")).toBeInTheDocument();
  });

  it("đang dùng mà sản phẩm đã ngừng xuất bản → cảnh báo không bán được", async () => {
    setup({ item: { productStatus: "UNPUBLISHED" } });
    await heading();
    expect(screen.getByText("Không bán được: sản phẩm chưa xuất bản")).toBeInTheDocument();
  });

  it("quy cách in cố định của bản duyệt; người không xem được thiết kế thì không hỏi ảnh", async () => {
    const { asked } = setup({ item: { print: PRINT } });
    await heading();
    expect(screen.getByText("In offset")).toBeInTheDocument();
    expect(asked().some((url) => url.includes(SNAPSHOT_ID))).toBe(false);
  });

  it("không có SKU → không tìm thấy, có đường về danh sách; không mời thử lại", async () => {
    setup({ missing: true });
    expect(await screen.findByText("Không tìm thấy SKU khách")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về danh sách" })).toHaveAttribute(
      "href",
      "/admin/customer-skus",
    );
    expect(screen.queryByRole("button", { name: "Thử lại" })).toBeNull();
  });
});

describe("việc theo trạng thái × vai", () => {
  it.each([
    ["ACTIVE", "salesManager", "Tạm chặn", true],
    ["BLOCKED", "salesManager", "Kích hoạt lại", true],
    ["OBSOLETE", "salesManager", null, false],
    ["ACTIVE", "sale", null, false],
    ["BLOCKED", "coordinator", null, false],
  ] as const)("%s, %s → nút chính %s", async (status, role, primary, menu) => {
    setup({ item: { status }, permissions: ROLES[role] });
    await heading();
    for (const name of ["Tạm chặn", "Kích hoạt lại"])
      expect(screen.queryByRole("button", { name }) !== null).toBe(name === primary);
    expect(screen.queryByRole("button", { name: "Thao tác khác với SKU" }) !== null).toBe(menu);
  });

  it("ngừng dùng nằm trong ⋯, hỏi lại; máy chủ từ chối thì câu tiếng Việt ngay trong hộp", async () => {
    const { user, post } = setup();
    post.mockRejectedValue(new ApiError(409, "INVALID_CUSTOMER_SKU_TRANSITION", "x"));
    await heading();
    await user.click(screen.getByRole("button", { name: "Thao tác khác với SKU" }));
    await user.click(await screen.findByRole("button", { name: "Ngừng dùng" }));
    const dialog = await screen.findByRole("dialog", { name: "Ngừng dùng SKU LY-12OZ-XANH?" });
    await user.click(within(dialog).getByRole("button", { name: "Ngừng dùng" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`/customer-skus/${SKU_ID}/obsoletion`));
    expect(await within(dialog).findByRole("alert")).not.toHaveTextContent("x");
  });

  it("kích hoạt lại khoá kèm lý do khi quy cách gốc chưa xuất bản", async () => {
    setup({ item: { status: "BLOCKED", sourceStatus: "OBSOLETE" } });
    await heading();
    expect(screen.getByRole("button", { name: "Kích hoạt lại" })).toBeDisabled();
    expect(screen.getByText(/chưa kích hoạt lại được/)).toBeInTheDocument();
  });
});

describe("tab theo quyền", () => {
  it("không có quyền của tab nào → không có dải tab, chỉ gọi SKU và quyền", async () => {
    const { asked } = setup({ permissions: ROLES.coordinator });
    await heading();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(new Set(asked())).toEqual(
      new Set(["/identity/me/permissions", `/customer-skus/${SKU_ID}`]),
    );
  });

  it("có giá vốn và lịch sử bán → hai tab; tab giá vốn rỗng nói chưa có", async () => {
    setup({
      permissions: [...ROLES.sale, ...COST, ...HISTORY],
      get: (url) => (url === "/customer-skus/LY-12OZ-XANH/cost-sheets" ? [] : undefined),
    });
    await heading();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Giá vốn",
      "Giá bán gần nhất",
    ]);
    expect(await screen.findByText("SKU này chưa có giá vốn")).toBeInTheDocument();
  });

  it("đọc được giá vốn nhưng không mở được trang giá vốn → không có tab đó", async () => {
    setup({ permissions: [...ROLES.sale, "sales-cost-sheets:READ"] });
    await heading();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("khách của Sale khác: tab giá bán nói lý do, phần còn lại của trang vẫn xem được", async () => {
    setup({
      permissions: [...ROLES.sale, ...HISTORY],
      searchParams: "?tab=last-sold",
      get: (url) => {
        if (url.startsWith("/orders/customer-history/"))
          throw new ApiError(
            409,
            "CUSTOMER_OWNED_BY_OTHER_SALES",
            "Khách này do Sale khác phụ trách",
          );
        return undefined;
      },
    });
    await heading();
    expect(await screen.findByRole("alert")).toHaveTextContent("Khách này do Sale khác phụ trách");
    expect(screen.getByText("LY-12OZ-XANH")).toBeInTheDocument();
  });
});
