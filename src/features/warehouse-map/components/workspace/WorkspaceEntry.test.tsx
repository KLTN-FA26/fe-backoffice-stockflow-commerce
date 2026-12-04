import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/render";

import { WorkspaceEntry } from "./WorkspaceEntry";

import type { AssignedWarehouses } from "@/lib/auth";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const assigned = vi.fn<() => AssignedWarehouses & { isLoading: boolean }>();
/** Quyền của người đang đăng nhập — mặc định mở được Danh mục kho. */
const me = vi.hoisted(() => ({
  state: {
    isPending: false,
    isSuccess: true,
    data: { roles: [], permissions: ["warehouse-warehouses:VIEW_PAGE"], dataScope: "ALL" },
  } as { isPending: boolean; isSuccess: boolean; data?: unknown },
}));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useAssignedWarehouses: () => assigned(),
  useMyPermissions: () => me.state,
}));

const CAN_LIST = { ...me.state };
afterEach(() => {
  replace.mockReset();
  me.state = CAN_LIST;
});

describe("vào tab Kho theo kho được gán (spec §5.3)", () => {
  it("được gán đúng một kho → vào thẳng kho đó", async () => {
    assigned.mockReturnValue({
      scope: "restricted",
      warehouses: [{ id: "wh-bd", prefix: "BD" }],
      isLoading: false,
    });
    renderWithProviders(<WorkspaceEntry />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/warehouse-map/BD"));
  });

  it("chưa được gán kho nào → báo liên hệ quản trị, không chuyển trang", () => {
    assigned.mockReturnValue({ scope: "restricted", warehouses: [], isLoading: false });
    renderWithProviders(<WorkspaceEntry />);
    expect(
      screen.getByText("Bạn chưa được gán kho nào — liên hệ quản trị viên"),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("được gán nhiều kho → Danh mục kho để chọn", async () => {
    assigned.mockReturnValue({
      scope: "restricted",
      warehouses: [
        { id: "wh-bd", prefix: "BD" },
        { id: "wh-hcm", prefix: "HCM" },
      ],
      isLoading: false,
    });
    renderWithProviders(<WorkspaceEntry />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/warehouses"));
  });

  it.each(["all", "unknown"] as const)("phạm vi %s → Danh mục kho", async (scope) => {
    assigned.mockReturnValue({ scope, warehouses: [], isLoading: false });
    renderWithProviders(<WorkspaceEntry />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/warehouses"));
  });

  it("đang tải quyền → chưa chuyển trang", () => {
    assigned.mockReturnValue({ scope: "unknown", warehouses: [], isLoading: true });
    renderWithProviders(<WorkspaceEntry />);
    expect(replace).not.toHaveBeenCalled();
  });

  // HOP-DONG-API-1 §E1 (lỗi "Kho" của Kế toán): không mở được Danh mục kho thì không chuyển tới trang sẽ bị chặn
  it("phạm vi all nhưng không có quyền xem danh mục kho → báo tại chỗ, không chuyển trang", () => {
    assigned.mockReturnValue({ scope: "all", warehouses: [], isLoading: false });
    me.state = {
      isPending: false,
      isSuccess: true,
      data: { roles: [], permissions: ["procurement-goods-receipts:VIEW_PAGE"], dataScope: "ALL" },
    };
    renderWithProviders(<WorkspaceEntry />);
    expect(screen.getByText("Không chọn được kho để làm việc")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("quyền đang tải → chưa chuyển sang Danh mục kho", () => {
    assigned.mockReturnValue({ scope: "all", warehouses: [], isLoading: false });
    me.state = { isPending: true, isSuccess: false };
    renderWithProviders(<WorkspaceEntry />);
    expect(replace).not.toHaveBeenCalled();
  });
});
