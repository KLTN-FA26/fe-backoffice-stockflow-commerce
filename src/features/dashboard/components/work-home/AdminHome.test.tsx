/** Trang chủ quản trị: tải quyền lỗi thì báo + "Thử lại" (không đứng ở khung chờ mãi); thử lại được thì hiện khối. */
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ADMIN_HOME_LABELS, DASHBOARD_LABELS, WORK_QUEUE_LABELS } from "@/constants/dashboard";

import { dashboardEndpoint, renderDashboard, signInDashboardActor } from "../../test-support";
import { AdminHome } from "./AdminHome";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => signInDashboardActor());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const ok = (data: unknown) => HttpResponse.json({ success: true, data });

describe("AdminHome", () => {
  it("tải quyền lỗi → báo + Thử lại; thử lại thành công → khối người dùng", async () => {
    let fail = true;
    server.use(
      http.get(dashboardEndpoint("/identity/me/permissions"), () =>
        fail
          ? HttpResponse.json({ success: false, message: "boom" }, { status: 500 })
          : ok({ roles: ["TEST"], permissions: ["identity-users:READ"], dataScope: "ALL" }),
      ),
      http.get(dashboardEndpoint("/identity/users"), () =>
        ok({
          items: [],
          page: 0,
          size: 1,
          totalElements: 3,
          totalPages: 3,
          hasNext: false,
          hasPrevious: false,
        }),
      ),
    );
    renderDashboard(<AdminHome choices={[]} onView={vi.fn()} />);
    const alert = await screen.findByRole("alert", undefined, { timeout: 4000 });
    expect(alert).toHaveTextContent(DASHBOARD_LABELS.permissionsError);
    expect(document.querySelector("[aria-busy]")).toBeNull();
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: DASHBOARD_LABELS.retry }));
    expect(
      await screen.findByRole("region", { name: ADMIN_HOME_LABELS.users }),
    ).toBeInTheDocument();
    // Trang quản trị giữ nút đọc lại số ngay trên dòng đầu
    expect(screen.getByRole("button", { name: WORK_QUEUE_LABELS.refresh })).toBeEnabled();
  });
});
