import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { INVENTORY_API, INVENTORY_LABELS, INVENTORY_ROUTES } from "@/constants/inventory";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";
import { STOCK_ADJUSTMENT_STATUS } from "@/constants/statuses";
import { clickRowAction } from "@/test/ui-actions";

import {
  adjustmentFixture,
  inventoryEndpoint,
  inventoryPermissions,
  renderInventory,
  setInventoryTestActor,
} from "../test-support";
import { AdjustmentList } from "./AdjustmentList";

// Nút "Tạo mới" trên thanh breadcrumb điều hướng bằng router của App Router
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const server = setupServer();
const endpoint = inventoryEndpoint(INVENTORY_API.adjustments);
const emptyPage = {
  items: [],
  page: 0,
  size: 15,
  totalElements: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
};
const {
  adjustmentApprove,
  adjustmentRead,
  adjustmentViewPage,
  movementRead,
  movementViewPage,
  stockUpdate,
} = INVENTORY_PERMISSIONS;
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
  // jsdom không có ResizeObserver / scrollIntoView mà `cmdk` (popover lọc trạng thái) dùng
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => undefined;
});
beforeEach(() => {
  localStorage.clear();
  setInventoryTestActor("Warehouse Manager");
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

function emptyList() {
  return http.get(endpoint, () => HttpResponse.json({ success: true, data: emptyPage }));
}

describe("adjustment queue", () => {
  it("approves from the row menu: one POST, the dialog closes and the row is posted", async () => {
    let row = adjustmentFixture();
    const approved = vi.fn();
    server.use(
      inventoryPermissions([adjustmentViewPage, adjustmentRead, adjustmentApprove]),
      http.get(endpoint, () =>
        HttpResponse.json({
          success: true,
          data: { ...emptyPage, items: [row], totalElements: 1 },
        }),
      ),
      http.post(inventoryEndpoint(INVENTORY_API.approval(row.adjustmentId)), () => {
        approved();
        row = { ...row, status: STOCK_ADJUSTMENT_STATUS.POSTED, postedAt: "2026-10-11T00:01:00Z" };
        return HttpResponse.json({ success: true, data: row });
      }),
    );
    renderInventory(<AdjustmentList />);
    await screen.findByText(row.number);
    const user = userEvent.setup();
    await clickRowAction(user, INVENTORY_LABELS.approve);
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: INVENTORY_LABELS.approve,
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(approved).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Đã ghi sổ")).toBeInTheDocument();
  });

  it("loads the URL approval queue and links its detail", async () => {
    const fixture = adjustmentFixture();
    server.use(
      inventoryPermissions([
        adjustmentViewPage,
        adjustmentRead,
        stockUpdate,
        movementViewPage,
        movementRead,
      ]),
      http.get(endpoint, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(params.get("status")).toBe(STOCK_ADJUSTMENT_STATUS.PENDING_APPROVAL);
        expect(params.get("page")).toBe("1");
        return HttpResponse.json({
          success: true,
          data: {
            items: [fixture],
            page: 1,
            size: 15,
            totalElements: 16,
            totalPages: 2,
            hasNext: false,
            hasPrevious: true,
          },
        });
      }),
    );
    renderInventory(<AdjustmentList />, "?status=PENDING_APPROVAL&page=2");
    expect(await screen.findByRole("link", { name: fixture.number })).toHaveAttribute(
      "href",
      INVENTORY_ROUTES.adjustment(fixture.adjustmentId),
    );
    expect(screen.getByRole("cell", { name: "Chờ duyệt" })).toBeInTheDocument();
    // Thao tác của dòng gom vào MỘT nút "⋯" (backoffice-erp-ui A6)
    expect(
      screen.getByRole("button", { name: `Thao tác — ${fixture.number}` }),
    ).toBeInTheDocument();
  });

  it.each([
    ["READ only", [adjustmentRead]],
    ["VIEW_PAGE only", [adjustmentViewPage]],
  ] as const)(
    "%s cannot open the adjustment page (needs VIEW_PAGE and READ)",
    async (_label, permissions) => {
      server.use(inventoryPermissions(permissions), emptyList());
      renderInventory(<AdjustmentList />);
      expect(await screen.findByText(INVENTORY_LABELS.denied)).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: INVENTORY_LABELS.adjustmentTitle }),
      ).not.toBeInTheDocument();
    },
  );

  it("READ without stock UPDATE sees no create action", async () => {
    setInventoryTestActor("Inventory Planner");
    server.use(inventoryPermissions([adjustmentViewPage, adjustmentRead]), emptyList());
    renderInventory(<AdjustmentList />);
    await screen.findByText(INVENTORY_LABELS.noAdjustments);
    expect(
      screen.queryByRole("button", { name: INVENTORY_LABELS.createAdjustment }),
    ).not.toBeInTheDocument();
  });

  it("a formerly privileged role without UPDATE gets no create action", async () => {
    setInventoryTestActor("System Admin");
    server.use(
      inventoryPermissions([adjustmentViewPage, adjustmentRead], ["SYSTEM_ADMIN"]),
      emptyList(),
    );
    renderInventory(<AdjustmentList />);
    await screen.findByText(INVENTORY_LABELS.noAdjustments);
    expect(
      screen.queryByRole("button", { name: INVENTORY_LABELS.createAdjustment }),
    ).not.toBeInTheDocument();
  });

  it("a non-allowlisted role with READ and UPDATE can open the queue and create", async () => {
    setInventoryTestActor("Accountant");
    server.use(
      inventoryPermissions([adjustmentViewPage, adjustmentRead, stockUpdate], ["ACCOUNTANT"]),
      emptyList(),
    );
    renderInventory(<AdjustmentList />);
    await screen.findByText(INVENTORY_LABELS.noAdjustments);
    // Tạo mới mở modal ngay trên danh sách, không chuyển trang
    await userEvent.click(screen.getByRole("button", { name: INVENTORY_LABELS.createAdjustment }));
    expect(
      await screen.findByRole("dialog", { name: INVENTORY_LABELS.createAdjustment }),
    ).toBeInTheDocument();
  });

  it("a formerly privileged role without adjustment READ is denied and nothing is fetched", async () => {
    const listed = vi.fn();
    server.use(
      inventoryPermissions([stockUpdate], ["WAREHOUSE_MANAGER"]),
      http.get(endpoint, () => {
        listed();
        return HttpResponse.json({ success: true, data: emptyPage });
      }),
    );
    renderInventory(<AdjustmentList />);
    expect(await screen.findByText(INVENTORY_LABELS.denied)).toBeInTheDocument();
    expect(screen.queryByText(INVENTORY_LABELS.adjustmentTitle)).not.toBeInTheDocument();
    expect(listed).not.toHaveBeenCalled();
  });

  it("shows nothing protected while permissions load and recovers after a permission error", async () => {
    let attempts = 0;
    server.use(
      http.get(inventoryEndpoint("/identity/me/permissions"), () => {
        attempts += 1;
        return attempts === 1
          ? HttpResponse.json({ success: false, errorCode: "SERVER_ERROR" }, { status: 500 })
          : HttpResponse.json({
              success: true,
              data: {
                roles: ["TEST"],
                permissions: [adjustmentViewPage, adjustmentRead],
                dataScope: "ALL",
              },
            });
      }),
      emptyList(),
    );
    renderInventory(<AdjustmentList />);
    expect(screen.queryByText(INVENTORY_LABELS.adjustmentTitle)).not.toBeInTheDocument();
    expect(await screen.findByText(UI_LABELS.loadError.permissionsTitle)).toBeInTheDocument();
    expect(screen.queryByText(INVENTORY_LABELS.adjustmentTitle)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: INVENTORY_LABELS.retry }));
    expect(await screen.findByText(INVENTORY_LABELS.noAdjustments)).toBeInTheDocument();
  });

  it("keeps a row with unknown backend reason/status visible", async () => {
    const fixture = adjustmentFixture({ reason: "FUTURE_REASON", status: "APPROVED" });
    server.use(
      inventoryPermissions([adjustmentViewPage, adjustmentRead]),
      http.get(endpoint, () =>
        HttpResponse.json({
          success: true,
          data: { ...emptyPage, items: [fixture], totalElements: 1, totalPages: 1 },
        }),
      ),
    );
    renderInventory(<AdjustmentList />);
    expect(await screen.findByRole("link", { name: fixture.number })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "FUTURE_REASON" })).toBeInTheDocument();
    expect(document.querySelector('[data-status="APPROVED"]')).not.toBeNull();
  });

  it("labels stock statuses in the filter and sends only the wire value", async () => {
    const statuses = vi.fn();
    server.use(
      inventoryPermissions([adjustmentViewPage, adjustmentRead]),
      http.get(endpoint, ({ request }) => {
        statuses(new URL(request.url).searchParams.get("status"));
        return HttpResponse.json({ success: true, data: emptyPage });
      }),
    );
    renderInventory(<AdjustmentList />);
    await screen.findByText(INVENTORY_LABELS.noAdjustments);
    // Trạng thái là một cột của bảng "Bộ lọc" trên thanh cấu hình (backoffice-erp-ui A3–A4)
    await userEvent.click(screen.getByRole("button", { name: /Bộ lọc/ }));
    const group = within(await screen.findByRole("region", { name: INVENTORY_LABELS.status }));
    const options = group.getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Chờ duyệt",
      "Đã ghi sổ",
      "Từ chối",
      "Đã rút yêu cầu",
    ]);
    expect(screen.queryByText("NCC từ chối")).not.toBeInTheDocument();
    await userEvent.click(group.getByRole("option", { name: "Từ chối" }));
    await waitFor(() => expect(statuses).toHaveBeenLastCalledWith("REJECTED"));
  });

  it("shows a rejected adjustment row with the Inventory label", async () => {
    const fixture = adjustmentFixture({ status: STOCK_ADJUSTMENT_STATUS.REJECTED });
    server.use(
      inventoryPermissions([adjustmentViewPage, adjustmentRead]),
      http.get(endpoint, () =>
        HttpResponse.json({
          success: true,
          data: { ...emptyPage, items: [fixture], totalElements: 1, totalPages: 1 },
        }),
      ),
    );
    renderInventory(<AdjustmentList />);
    expect(await screen.findByRole("cell", { name: "Từ chối" })).toBeInTheDocument();
    expect(screen.queryByText("NCC từ chối")).not.toBeInTheDocument();
  });

  it("labels known reasons, reads a carton delta as whole cartons and keeps unknown reasons raw", async () => {
    const carton = "d0000001-0000-4000-8000-0000000000c1";
    const up = adjustmentFixture({
      reason: "FOUND",
      direction: "RESTOCK",
      nominalQty: 120,
      stockPackageId: carton,
      number: "ADJ-UP",
    });
    const variance = adjustmentFixture({
      reason: "COUNT_VARIANCE",
      direction: "WRITE_OFF",
      nominalQty: 120,
      stockPackageId: carton,
      cycleCountLineId: "d0000001-0000-4000-8000-0000000000c2",
      number: "ADJ-COUNT",
    });
    const legacy = adjustmentFixture({
      reason: "SCRAP",
      direction: "WRITE_OFF",
      nominalQty: null,
      number: "ADJ-OLD",
    });
    const future = adjustmentFixture({ reason: "FUTURE_REASON", number: "ADJ-FUTURE" });
    server.use(
      inventoryPermissions([adjustmentViewPage, adjustmentRead]),
      http.get(endpoint, () =>
        HttpResponse.json({
          success: true,
          data: {
            ...emptyPage,
            items: [up, variance, legacy, future],
            totalElements: 4,
            totalPages: 1,
          },
        }),
      ),
    );
    renderInventory(<AdjustmentList />);
    const row = async (name: string) => {
      const found = (await screen.findByRole("link", { name })).closest("tr");
      if (!found) throw new Error("row not rendered");
      return found;
    };
    const upRow = await row("ADJ-UP");
    expect(within(upRow).getByRole("cell", { name: "Tìm thấy thùng" })).toBeInTheDocument();
    expect(within(upRow).getByRole("cell", { name: "+1 thùng (+120 cái)" })).toBeInTheDocument();
    const varianceRow = await row("ADJ-COUNT");
    expect(
      within(varianceRow).getByRole("cell", { name: "Chênh lệch kiểm kê" }),
    ).toBeInTheDocument();
    expect(
      within(varianceRow).getByRole("cell", { name: "−1 thùng (−120 cái)" }),
    ).toBeInTheDocument();
    // ADR-0011: without the carton's nominalQty the delta is still one whole carton, with no unit count.
    const legacyRow = await row("ADJ-OLD");
    expect(
      within(legacyRow).getByRole("cell", { name: "Phế phẩm (phiếu cũ)" }),
    ).toBeInTheDocument();
    expect(within(legacyRow).getByRole("cell", { name: "−1 thùng" })).toBeInTheDocument();
    const futureRow = await row("ADJ-FUTURE");
    expect(within(futureRow).getByRole("cell", { name: "FUTURE_REASON" })).toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: "DAMAGED" })).not.toBeInTheDocument();
  });
});
