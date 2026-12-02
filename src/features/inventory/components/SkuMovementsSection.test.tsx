import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { INVENTORY_API, INVENTORY_LABELS, STOCK_MOVEMENT_LABELS } from "@/constants/inventory";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";

import {
  inventoryEndpoint,
  inventoryPermissions,
  renderInventory,
  setInventoryTestActor,
} from "../test-support";
import { SkuMovementsSection } from "./SkuMovementsSection";

const server = setupServer();
const emptyPage = {
  items: [],
  page: 0,
  size: 15,
  totalElements: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
};

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => setInventoryTestActor("Warehouse Staff"));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function serveMovements() {
  const seen = vi.fn();
  server.use(
    http.get(inventoryEndpoint(INVENTORY_API.movements), ({ request }) => {
      const url = new URL(request.url);
      seen({ sku: url.searchParams.get("sku"), page: url.searchParams.get("page") });
      return HttpResponse.json({ success: true, data: emptyPage });
    }),
  );
  return seen;
}

describe("SkuMovementsSection", () => {
  it("đọc sổ kho theo đúng SKU, rỗng thì giữ bảng và báo chưa có biến động", async () => {
    server.use(inventoryPermissions([INVENTORY_PERMISSIONS.movementRead]));
    const seen = serveMovements();
    renderInventory(<SkuMovementsSection sku="CUP-PP-500" />);

    expect(await screen.findByText(INVENTORY_LABELS.noMovements)).toBeInTheDocument();
    // Nằm trong tab "Biến động gần đây" → không lặp tiêu đề (backoffice-erp-ui B14)
    expect(screen.queryByRole("heading", { name: INVENTORY_LABELS.skuMovementsTitle })).toBeNull();
    expect(seen).toHaveBeenCalledWith({ sku: "CUP-PP-500", page: "0" });
    expect(screen.queryByRole("columnheader", { name: INVENTORY_LABELS.sku })).toBeNull();
  });

  it("tab Kho: chỉ sổ kho của kho đó; lọc loại trên header gửi BE, lọc ra rỗng → nút Bỏ bộ lọc", async () => {
    server.use(inventoryPermissions([INVENTORY_PERMISSIONS.movementRead]));
    const params: URLSearchParams[] = [];
    server.use(
      http.get(inventoryEndpoint(INVENTORY_API.movements), ({ request }) => {
        params.push(new URL(request.url).searchParams);
        return HttpResponse.json({ success: true, data: emptyPage });
      }),
    );
    renderInventory(<SkuMovementsSection sku="CUP-PP-500" warehouseId="wh-bdg" />);
    const user = userEvent.setup();
    await screen.findByText(INVENTORY_LABELS.noMovements);
    expect(params[0]?.get("warehouseId")).toBe("wh-bdg");

    await user.click(
      screen.getByRole("button", {
        name: `Lọc ${INVENTORY_LABELS.movementType.toLocaleLowerCase("vi")}`,
      }),
    );
    await user.click(await screen.findByText(STOCK_MOVEMENT_LABELS.PICK));
    await waitFor(() => expect(params.at(-1)?.get("type")).toBe("PICK"));
    expect(params.at(-1)?.get("warehouseId")).toBe("wh-bdg");
    expect(
      await screen.findByRole("button", { name: INVENTORY_LABELS.stockItemsFilter.clear }),
    ).toBeInTheDocument();
  });

  it("thiếu quyền đọc biến động → không gọi API, không hiện mục", async () => {
    const permissions = vi.fn();
    server.use(
      http.get(inventoryEndpoint("/identity/me/permissions"), () => {
        permissions();
        return HttpResponse.json({
          success: true,
          data: { roles: ["TEST"], permissions: [], dataScope: "ALL" },
        });
      }),
    );
    const seen = serveMovements();
    renderInventory(<SkuMovementsSection sku="CUP-PP-500" />);

    await waitFor(() => expect(permissions).toHaveBeenCalled());
    expect(screen.queryByText(INVENTORY_LABELS.skuMovementsTitle)).not.toBeInTheDocument();
    expect(seen).not.toHaveBeenCalled();
  });
});
