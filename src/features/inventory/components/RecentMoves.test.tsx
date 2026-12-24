import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  INVENTORY_API,
  INVENTORY_LABELS,
  INVENTORY_ROUTES,
  INVENTORY_STORAGE_KEYS,
  enumLabel,
} from "@/constants/inventory";
import { MOVE_LABELS } from "@/constants/move";
import { PAGE_SIZE } from "@/constants/table";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";

import {
  inventoryEndpoint,
  inventoryPermissions,
  renderInventory,
  setInventoryTestActor,
} from "../test-support";
import { RecentMoves } from "./RecentMoves";

const server = setupServer();
const endpoint = inventoryEndpoint(INVENTORY_API.movements);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  localStorage.clear();
  setInventoryTestActor("Warehouse Staff");
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const emptyPage = {
  items: [],
  page: 0,
  size: 10,
  totalElements: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
};

describe("RecentMoves", () => {
  it("asks the ledger for MOVE lines only, newest first (BE order), and links to the full history", async () => {
    const asked = vi.fn();
    server.use(
      inventoryPermissions([INVENTORY_PERMISSIONS.movementRead]),
      http.get(endpoint, ({ request }) => {
        asked(Object.fromEntries(new URL(request.url).searchParams));
        return HttpResponse.json({
          success: true,
          data: {
            items: [
              {
                movementId: crypto.randomUUID(),
                type: "MOVE",
                sku: "CUP-PP-500",
                fromLocation: "HCM-A01-1-A",
                toLocation: "HCM-PACK01",
                quantity: 5,
                referenceType: "MOVE_TASK",
                occurredAt: "2026-10-19T03:00:00Z",
              },
            ],
            page: 0,
            size: 10,
            totalElements: 1,
            totalPages: 1,
            hasNext: false,
            hasPrevious: false,
          },
        });
      }),
    );
    renderInventory(<RecentMoves warehouseId="wh-1" />);
    expect(await screen.findByText("HCM-PACK01")).toBeInTheDocument();
    // Chỉ sổ kho của kho trong tab theo kho
    expect(asked).toHaveBeenCalledWith({
      page: "0",
      size: String(PAGE_SIZE.md),
      type: "MOVE",
      warehouseId: "wh-1",
    });
    expect(screen.getByRole("link", { name: MOVE_LABELS.recentAll })).toHaveAttribute(
      "href",
      INVENTORY_ROUTES.movements,
    );
    // Danh sách chỉ có MOVE: không còn ghi chú loại biến động, cũng không có cột loại
    expect(screen.queryByText(new RegExp(INVENTORY_LABELS.movementType))).not.toBeInTheDocument();
    expect(
      screen.queryByRole("columnheader", { name: INVENTORY_LABELS.movementType }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: INVENTORY_LABELS.sku })).toBeInTheDocument();
  });

  it("ô tìm LPN và lọc SKU / vị trí trên header cột gửi tham số BE, có chip; Đặt lại bỏ hết", async () => {
    const asked = vi.fn();
    server.use(
      inventoryPermissions([INVENTORY_PERMISSIONS.movementRead]),
      http.get(endpoint, ({ request }) => {
        asked(Object.fromEntries(new URL(request.url).searchParams));
        return HttpResponse.json({ success: true, data: emptyPage });
      }),
    );
    const user = userEvent.setup();
    renderInventory(<RecentMoves warehouseId="wh-1" />);
    await screen.findByText(MOVE_LABELS.recentEmpty);
    await user.type(
      screen.getByPlaceholderText(MOVE_LABELS.recentSearchPlaceholder),
      "LPN-20261123",
    );
    await waitFor(() =>
      expect(asked).toHaveBeenLastCalledWith(expect.objectContaining({ lpn: "LPN-20261123" })),
    );
    await user.click(screen.getByRole("button", { name: `Lọc ${INVENTORY_LABELS.sku}` }));
    await user.type(
      await screen.findByPlaceholderText(MOVE_LABELS.recentColumnSearch(INVENTORY_LABELS.sku)),
      "CUP",
    );
    await waitFor(() =>
      expect(asked).toHaveBeenLastCalledWith(
        expect.objectContaining({ lpn: "LPN-20261123", sku: "CUP", type: "MOVE" }),
      ),
    );
    // Có lọc mà rỗng → "không tìm thấy", khác "chưa có lần chuyển"
    expect(await screen.findByText(INVENTORY_LABELS.noResults)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: `Xoá ${MOVE_LABELS.recentSummaryColumnSearch}` }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Đặt lại" }));
    await waitFor(() =>
      expect(asked).toHaveBeenLastCalledWith(
        expect.not.objectContaining({ sku: expect.anything() }),
      ),
    );
    expect(await screen.findByText(MOVE_LABELS.recentEmpty)).toBeInTheDocument();
  });

  it("lọc trạng thái trên trang đang xem (BE không có tham số), có ghi chú phạm vi + chip; ẩn hiện cột lưu máy", async () => {
    const asked = vi.fn();
    const line = (sku: string, status: string) => ({
      movementId: crypto.randomUUID(),
      type: "MOVE",
      sku,
      fromLocation: "HCM-A01-1-A",
      toLocation: "HCM-PACK01",
      quantity: 5,
      status,
      referenceType: "MOVE_TASK",
      occurredAt: "2026-10-19T03:00:00Z",
    });
    server.use(
      inventoryPermissions([INVENTORY_PERMISSIONS.movementRead]),
      http.get(endpoint, ({ request }) => {
        asked(Object.fromEntries(new URL(request.url).searchParams));
        return HttpResponse.json({
          success: true,
          data: {
            ...emptyPage,
            items: [line("CUP-AVAIL", "AVAILABLE"), line("CUP-QUAR", "QUARANTINE")],
            totalElements: 2,
            totalPages: 1,
          },
        });
      }),
    );
    const user = userEvent.setup();
    renderInventory(<RecentMoves warehouseId="wh-1" />);
    await screen.findByText("CUP-QUAR");
    expect(screen.queryByText(MOVE_LABELS.recentStatusPageOnly)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Bộ lọc/ }));
    const statuses = within(await screen.findByRole("region", { name: INVENTORY_LABELS.status }));
    await user.click(
      statuses.getByRole("option", {
        name: enumLabel(INVENTORY_LABELS.stockStatusLabel, "QUARANTINE"),
      }),
    );
    await waitFor(() => expect(screen.queryByText("CUP-AVAIL")).not.toBeInTheDocument());
    expect(screen.getByText("CUP-QUAR")).toBeInTheDocument();
    expect(screen.getByText(MOVE_LABELS.recentStatusPageOnly)).toBeInTheDocument();
    // Không gửi trạng thái lên BE, không gọi lại API
    expect(asked).toHaveBeenCalledTimes(1);
    expect(asked.mock.lastCall?.[0]).not.toHaveProperty("status");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: `Xoá ${INVENTORY_LABELS.status}` }));
    expect(await screen.findByText("CUP-AVAIL")).toBeInTheDocument();

    // Ẩn cột Người thực hiện: header mất, chip x/y, lưu localStorage; Thời điểm khoá
    await user.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    expect(
      await screen.findByRole("option", { name: INVENTORY_LABELS.occurredAt }),
    ).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("option", { name: INVENTORY_LABELS.actor }));
    await waitFor(() =>
      expect(
        screen.queryByRole("columnheader", { name: INVENTORY_LABELS.actor }),
      ).not.toBeInTheDocument(),
    );
    expect(
      JSON.parse(localStorage.getItem(INVENTORY_STORAGE_KEYS.recentMoveColumns) ?? "{}")
        .visibleColumns,
    ).not.toContain("actor");
    await user.keyboard("{Escape}");
    await user.click(
      screen.getByRole("button", { name: `Xoá ${INVENTORY_LABELS.summaryColumns}` }),
    );
    expect(
      await screen.findByRole("columnheader", { name: INVENTORY_LABELS.actor }),
    ).toBeInTheDocument();
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it("says so when there is no move yet", async () => {
    server.use(
      inventoryPermissions([INVENTORY_PERMISSIONS.movementRead]),
      http.get(endpoint, () =>
        HttpResponse.json({
          success: true,
          data: {
            items: [],
            page: 0,
            size: 10,
            totalElements: 0,
            totalPages: 0,
            hasNext: false,
            hasPrevious: false,
          },
        }),
      ),
    );
    renderInventory(<RecentMoves warehouseId="wh-1" />);
    expect(await screen.findByText(MOVE_LABELS.recentEmpty)).toBeInTheDocument();
  });

  it("without inventory-stock-movements:READ it only explains, and never calls the ledger", async () => {
    server.use(inventoryPermissions([INVENTORY_PERMISSIONS.stockUpdate]));
    renderInventory(<RecentMoves warehouseId="wh-1" actions={<button>Tạo lệnh</button>} />);
    await waitFor(() =>
      expect(screen.getByText(MOVE_LABELS.recentUnavailable)).toBeInTheDocument(),
    );
    // Vẫn có `actions` của trang; link sang sổ kho thì không
    expect(screen.getByRole("button", { name: "Tạo lệnh" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: MOVE_LABELS.recentAll })).not.toBeInTheDocument();
    // Give a stray request time to surface (onUnhandledRequest: "error" would fail the test).
    await new Promise((resolve) => setTimeout(resolve, 100));
  });
});
