import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  INVENTORY_API,
  INVENTORY_LABELS,
  INVENTORY_ROUTES,
  STOCK_MOVEMENT_LABELS,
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
beforeEach(() => setInventoryTestActor("Warehouse Staff"));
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
    // Danh sách chỉ có MOVE: ghi chú "Loại biến động" thay cho cột loại (bỏ để bảng gọn)
    expect(screen.getByText(new RegExp(STOCK_MOVEMENT_LABELS.MOVE))).toBeInTheDocument();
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
