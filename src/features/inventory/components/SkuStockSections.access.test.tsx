import { focusManager, onlineManager } from "@tanstack/react-query";
import { cleanup, act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { INVENTORY_LABELS } from "@/constants/inventory";
import { INVENTORY_OVERVIEW_PERMISSIONS, WAREHOUSE_PERMISSIONS } from "@/constants/permissions";

import {
  OVERVIEW_RESERVATION,
  inventoryPermissions,
  overviewHandlers,
  renderInventory,
  setInventoryTestActor,
} from "../test-support";
import { SkuStockSections } from "./SkuStockSections";

import type { PermissionCode } from "@/lib/auth";

const { stockRead, reservationRead } = INVENTORY_OVERVIEW_PERMISSIONS;
const warehouseRead = WAREHOUSE_PERMISSIONS.read;
const server = setupServer();
// Every request that left the page, as backend path + query (the BFF base path stripped).
const sent: string[] = [];
const sentTo = (path: string) => sent.filter((url) => url.startsWith(path));

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
  server.events.on("request:start", ({ request }) => {
    const url = new URL(request.url);
    sent.push(`${url.pathname.replace("/api/backend", "")}${url.search}`);
  });
});
beforeEach(() => setInventoryTestActor("Warehouse Staff"));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  sent.length = 0;
  onlineManager.setOnline(true);
  focusManager.setFocused(undefined);
});
afterAll(() => server.close());

function open(permissions: PermissionCode[]) {
  server.use(inventoryPermissions(permissions), ...overviewHandlers());
  renderInventory(<SkuStockSections sku="CUP-PP-500" />);
}

describe("SkuStockSections access", () => {
  it("stock-only: opens, shows stock and never asks for reservations", async () => {
    open([stockRead]);
    expect(
      await screen.findByRole("heading", { name: INVENTORY_LABELS.stockLevelsTitle }),
    ).toBeInTheDocument();
    expect(await screen.findByText("HN01")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: INVENTORY_LABELS.reservationsTitle })).toBeNull();
    expect(sentTo("/inventory/reservations")).toEqual([]);
    expect(sentTo("/inventory/stock-levels")).toHaveLength(1);
  });

  it("reservation-only: opens and reads holds by SKU without any stock, ATP or alert request", async () => {
    open([reservationRead]);
    expect(await screen.findByText(OVERVIEW_RESERVATION.orderNumber)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: INVENTORY_LABELS.stockLevelsTitle })).toBeNull();
    expect(sentTo("/inventory/reservations")).toHaveLength(1);
    expect(sentTo("/inventory/reservations")[0]).toContain("sku=CUP-PP-500");
    for (const path of [
      "/inventory/stock-levels",
      "/inventory/warehouses",
      "/inventory/stock-items",
      "/warehouses",
    ]) {
      expect(sentTo(path)).toEqual([]);
    }
  });

  it("both: shows the stock and the reservation sections", async () => {
    open([stockRead, reservationRead]);
    expect(
      await screen.findByRole("heading", { name: INVENTORY_LABELS.stockLevelsTitle }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: INVENTORY_LABELS.reservationsTitle }),
    ).toBeInTheDocument();
    await waitFor(() => expect(sentTo("/inventory/reservations")).toHaveLength(1));
    expect(sentTo("/inventory/stock-levels")).toHaveLength(1);
  });
});

describe("warehouse directory authorization", () => {
  const openHn01 = async () => {
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: `${INVENTORY_LABELS.viewWarehouse} HN01` }),
    );
    return user;
  };

  it("stock READ without warehouse READ (QC): levels only — no directory, stock-item or ATP read", async () => {
    open([stockRead]);
    await openHn01();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      `${INVENTORY_LABELS.directoryForbidden}: HN01`,
    );
    expect(screen.getByText("HN01", { selector: "td" })).toBeInTheDocument();
    expect(sentTo("/inventory/stock-levels")).toHaveLength(1);
    expect(sentTo("/warehouses")).toEqual([]);
    expect(sentTo("/inventory/warehouses")).toEqual([]);
    expect(sentTo("/inventory/stock-items/atp")).toEqual([]);
  });

  it("stock + warehouse READ: directory resolves the code, stock items by id, ATP by code", async () => {
    open([stockRead, warehouseRead]);
    await openHn01();
    await waitFor(() => expect(sentTo("/inventory/stock-items/atp")).toHaveLength(1));
    expect(sentTo("/warehouses")).toHaveLength(1);
    expect(
      sentTo("/inventory/warehouses/0e380000-0000-4000-8000-0000000000a1/stock-items"),
    ).toHaveLength(1);
    expect(sentTo("/inventory/stock-items/atp")[0]).toContain("warehouse=HN01");
  });

  it("reservation READ only: holds load and the directory is never read", async () => {
    open([reservationRead]);
    await waitFor(() => expect(sentTo("/inventory/reservations")).toHaveLength(1));
    expect(sentTo("/warehouses")).toEqual([]);
  });

  it("losing warehouse READ mid-session stops the resolved warehouse driving new reads", async () => {
    const refocus = () =>
      act(() => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
      });
    open([stockRead, reservationRead, warehouseRead]);
    await openHn01();
    await waitFor(() => expect(sentTo("/inventory/stock-items/atp")).toHaveLength(1));
    expect(await screen.findByRole("checkbox")).toBeInTheDocument();
    // Permissions refetch on focus; the next answer no longer carries warehouse READ.
    server.use(inventoryPermissions([stockRead, reservationRead]));
    refocus();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      `${INVENTORY_LABELS.directoryForbidden}: HN01`,
    );
    expect(screen.queryByRole("heading", { name: /Tồn theo vị trí và lô/ })).toBeNull();
    // Nor can the reservation filter narrow by that warehouse any more.
    expect(screen.queryByRole("checkbox")).toBeNull();
    // From here on the cached warehouse must drive no read, even on the next refocus.
    const items = sentTo("/inventory/warehouses").length;
    const atp = sentTo("/inventory/stock-items/atp").length;
    const directory = sentTo("/warehouses").length;
    refocus();
    await waitFor(() => expect(sentTo("/identity/me/permissions").length).toBeGreaterThan(2));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(sentTo("/inventory/warehouses")).toHaveLength(items);
    expect(sentTo("/inventory/stock-items/atp")).toHaveLength(atp);
    expect(sentTo("/warehouses")).toHaveLength(directory);
    act(() => focusManager.setFocused(undefined));
  });
});

describe("tab Kho — giữ chỗ luôn theo kho của tab", () => {
  it("không có warehouse READ: vẫn gửi warehouse của tab ngay request đầu, không đọc danh mục kho", async () => {
    server.use(inventoryPermissions([reservationRead]), ...overviewHandlers());
    renderInventory(<SkuStockSections sku="CUP-PP-500" fixedWarehouse="HN01" />);
    await waitFor(() => expect(sentTo("/inventory/reservations")).toHaveLength(1));
    expect(sentTo("/inventory/reservations")[0]).toContain("warehouse=HN01");
    expect(sentTo("/warehouses")).toEqual([]);
  });

  it("có warehouse READ: request đầu tiên đã có warehouse, không có lần nào gửi thiếu", async () => {
    server.use(
      inventoryPermissions([stockRead, reservationRead, warehouseRead]),
      ...overviewHandlers(),
    );
    renderInventory(<SkuStockSections sku="CUP-PP-500" fixedWarehouse="HN01" />);
    await waitFor(() => expect(sentTo("/inventory/reservations").length).toBeGreaterThan(0));
    for (const url of sentTo("/inventory/reservations")) expect(url).toContain("warehouse=HN01");
  });
});
