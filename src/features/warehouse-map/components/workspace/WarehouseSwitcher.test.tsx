import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/render";

import { WarehouseCrumb } from "./WarehouseCrumb";
import { WarehouseSwitcher } from "./WarehouseSwitcher";

import type { AssignedWarehouses } from "@/lib/auth";

vi.mock("next/navigation", () => ({ usePathname: () => "/admin/warehouse-map/BD/slotting" }));
vi.mock("@/features/warehouse-map/workspace", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/warehouse-map/workspace")>()),
  useWorkspaceWarehouses: () => ({
    warehouses: [
      { id: "wh-bd", prefix: "BD", name: "Kho Bình Dương" },
      { id: "wh-hcm", prefix: "HCM", name: "Kho Hồ Chí Minh" },
    ],
  }),
}));
const assigned = vi.fn<() => AssignedWarehouses & { isLoading: boolean }>();
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useAssignedWarehouses: () => assigned(),
}));

describe("đổi kho ở đầu panel tab Kho (không ở breadcrumb)", () => {
  it("restricted: vẫn liệt kê mọi kho, kho không được gán có nhãn (bản đồ mở được — 06)", async () => {
    assigned.mockReturnValue({
      scope: "restricted",
      warehouses: [{ id: "wh-bd", prefix: "BD" }],
      isLoading: false,
    });
    renderWithProviders(<WarehouseSwitcher />);
    await userEvent.click(screen.getByRole("button", { name: /Đổi kho/ }));
    const hcm = screen.getByRole("link", { name: /HCM/ });
    expect(hcm).toHaveTextContent("Không được gán");
    expect(screen.getByRole("link", { name: /BD/ })).not.toHaveTextContent("Không được gán");
  });

  it("chọn kho khác → giữ trang đang mở (slotting) ở kho mới", async () => {
    assigned.mockReturnValue({ scope: "all", warehouses: [], isLoading: false });
    renderWithProviders(<WarehouseSwitcher />);
    await userEvent.click(screen.getByRole("button", { name: /Đổi kho/ }));
    expect(screen.getByRole("link", { name: /HCM/ })).toHaveAttribute(
      "href",
      "/admin/warehouse-map/HCM/slotting",
    );
    await userEvent.click(screen.getByRole("link", { name: /HCM/ }));
    expect(screen.queryByRole("link", { name: /HCM/ })).toBeNull();
  });

  it("breadcrumb chỉ hiện kho đang làm việc, không có nút đổi kho", () => {
    renderWithProviders(<WarehouseCrumb />);
    expect(screen.getByText("BD")).toBeInTheDocument();
    expect(screen.getByText("· Kho Bình Dương")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
