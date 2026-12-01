import { Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";
import { TooltipProvider } from "@/components/ui/tooltip";

import { WarehouseList } from "./WarehouseList";

import type { PermissionCode } from "@/lib/auth";

const L = UI_LABELS.warehouseMap;

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView ??= () => {};

const warehouse = (prefix: string, name: string, address: string) => ({
  id: `wh-${prefix}`,
  prefix,
  name,
  address,
  mapUnit: "M",
  mapWidth: 60,
  mapHeight: 40,
  status: "ACTIVE",
  version: 0,
});
const ROWS = [
  warehouse("BDG", "Kho Bình Dương", "KCN Sóng Thần 1, TP. Hồ Chí Minh"),
  warehouse("HNI", "Kho Hà Nội", "KCN Quang Minh, TP. Hà Nội"),
];
const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 15,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

const READER: PermissionCode[] = ["warehouse-warehouses:VIEW_PAGE", "warehouse-warehouses:READ"];
const CREATOR: PermissionCode[] = [...READER, "warehouse-warehouses:CREATE"];

function setup(permissions: readonly PermissionCode[]) {
  const listParams: unknown[] = [];
  vi.spyOn(api, "get").mockImplementation(async (url: string, config?: { params?: unknown }) => {
    if (url === "/identity/me/permissions")
      return { data: { roles: ["TEST"], permissions, dataScope: "ALL" } };
    if (url === "/warehouses") {
      listParams.push(config?.params);
      return { data: page(ROWS) };
    }
    throw new Error(`Không có mock cho GET ${url}`);
  });
  useAuthStore.setState({
    user: {
      userId: "u-test",
      fullName: "Test",
      email: "t@example.com",
      roles: ["TEST"],
      username: "test",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
    impersonatedRole: null,
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NuqsTestingAdapter hasMemory>
        <TooltipProvider>
          <Suspense fallback={<div>loading</div>}>
            <WarehouseList />
          </Suspense>
        </TooltipProvider>
      </NuqsTestingAdapter>
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), listParams };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Danh mục kho — chuẩn ERP (backoffice-erp-ui A1–A5)", () => {
  it("nút tạo kho là 'Tạo mới' trên thanh breadcrumb, chỉ khi có quyền tạo", async () => {
    setup(CREATOR);
    await screen.findByText("Kho Bình Dương");
    const create = screen.getByRole("button", { name: L.createAria });
    expect(document.getElementById("header-actions")).toContainElement(create);
    // Không còn nút tạo trong toolbar
    expect(screen.queryByRole("button", { name: L.create })).not.toBeInTheDocument();
  });

  it("không có quyền tạo → không có nút Tạo mới", async () => {
    setup(READER);
    await screen.findByText("Kho Bình Dương");
    expect(screen.queryByRole("button", { name: L.createAria })).not.toBeInTheDocument();
  });

  it("trạng thái chọn trong bảng 'Bộ lọc' → gửi BE `status`, có chip", async () => {
    const { user, listParams } = setup(READER);
    await screen.findByText("Kho Bình Dương");
    await user.click(screen.getByRole("button", { name: "Bộ lọc" }));
    const column = await screen.findByRole("region", { name: "Trạng thái" });
    await user.click(within(column).getByRole("option", { name: "Ngưng hoạt động" }));
    await waitFor(() =>
      expect(listParams.at(-1)).toEqual(expect.objectContaining({ status: "INACTIVE" })),
    );
    expect(screen.getByRole("button", { name: `Xoá ${L.statusFilter}` })).toBeInTheDocument();
  });

  it("lọc Địa chỉ trên header cột: lọc trang đang xem, không gọi lại API; X trả lại dòng", async () => {
    const { user, listParams } = setup(READER);
    await screen.findByText("Kho Hà Nội");
    const calls = listParams.length;
    await user.click(screen.getByRole("button", { name: `Lọc ${L.column.address}` }));
    await user.type(await screen.findByPlaceholderText(L.columnSearch(L.column.address)), "ha noi");
    await waitFor(() => expect(screen.queryByText("Kho Bình Dương")).not.toBeInTheDocument());
    expect(screen.getByText("Kho Hà Nội")).toBeInTheDocument();
    expect(screen.getByText(L.pageScope)).toBeInTheDocument();
    expect(listParams).toHaveLength(calls);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: `Xoá ${L.summaryColumnSearch}` }));
    expect(await screen.findByText("Kho Bình Dương")).toBeInTheDocument();
  });
});
