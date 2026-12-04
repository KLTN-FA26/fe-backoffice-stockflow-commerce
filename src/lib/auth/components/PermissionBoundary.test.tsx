/** Trang 403 của `PermissionBoundary` (vòng kiểm 3, P1): nói cần quyền gì, nhờ ai, có lối về trang chủ. */
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES } from "@/constants";
import { PERMISSION_UI, PRODUCTION_ORDER_PERMISSIONS } from "@/constants/permissions";
import { mockApi, renderScreen } from "@/test/api-screen";

import { PermissionBoundary } from "./PermissionBoundary";

afterEach(() => vi.restoreAllMocks());

describe("PermissionBoundary — trang không có quyền", () => {
  it("liệt kê quyền còn thiếu bằng tiếng Việt, nói nhờ ai và dẫn về trang chủ", async () => {
    mockApi("SALES_STAFF");
    renderScreen(
      <PermissionBoundary permissions={[PRODUCTION_ORDER_PERMISSIONS.update]}>
        <p>nội dung</p>
      </PermissionBoundary>,
      "SALES_STAFF",
    );
    expect(await screen.findByText(PERMISSION_UI.deniedTitle)).toBeInTheDocument();
    expect(screen.getByText(/Đơn sản xuất — sửa/)).toBeInTheDocument();
    expect(screen.getByText(PERMISSION_UI.deniedWhoToAsk)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: PERMISSION_UI.backHome })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.home,
    );
    expect(screen.queryByText("nội dung")).toBeNull();
  });

  it("đủ quyền → hiện nội dung", async () => {
    mockApi("PRODUCTION_COORDINATOR", {}, { extra: [PRODUCTION_ORDER_PERMISSIONS.viewPage] });
    renderScreen(
      <PermissionBoundary permissions={[PRODUCTION_ORDER_PERMISSIONS.viewPage]}>
        <p>nội dung</p>
      </PermissionBoundary>,
      "PRODUCTION_COORDINATOR",
    );
    expect(await screen.findByText("nội dung")).toBeInTheDocument();
  });
});
