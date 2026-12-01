import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { INVENTORY_LABELS, INVENTORY_MESSAGES } from "@/constants/inventory";
import { INVENTORY_OVERVIEW_PERMISSIONS, WAREHOUSE_PERMISSIONS } from "@/constants/permissions";
import { pickOption } from "@/test/ui-actions";

import {
  OVERVIEW_LEVELS,
  OVERVIEW_RESERVATION,
  OVERVIEW_STOCK_ITEMS,
  OVERVIEW_WAREHOUSE,
  inventoryPermissions,
  overviewHandlers,
  overviewPage,
  renderInventory,
  setInventoryTestActor,
} from "../test-support";
import { SkuStockSections } from "./SkuStockSections";

const ALL = [...Object.values(INVENTORY_OVERVIEW_PERMISSIONS), WAREHOUSE_PERMISSIONS.read];
const server = setupServer();
const sent: URL[] = [];
const sentTo = (path: string) =>
  sent.filter((url) => url.pathname.replace("/api/backend", "").startsWith(path));
const stockItemsPath = `/inventory/warehouses/${OVERVIEW_WAREHOUSE.id}/stock-items`;

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
  server.events.on("request:start", ({ request }) => sent.push(new URL(request.url)));
});
beforeEach(() => setInventoryTestActor("Warehouse Manager"));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  sent.length = 0;
});
afterAll(() => server.close());

async function openFor(
  sku: string,
  overrides: Parameters<typeof overviewHandlers>[0] = {},
  fixedWarehouse?: string,
) {
  server.use(inventoryPermissions(ALL), ...overviewHandlers(overrides));
  renderInventory(<SkuStockSections sku={sku} fixedWarehouse={fixedWarehouse} />);
  return userEvent.setup();
}

const region = (name: string | RegExp) => screen.findByRole("region", { name });
const levelsRegion = () => region(INVENTORY_LABELS.stockLevelsTitle);

async function openWarehouse(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.click(
    await screen.findByRole("button", { name: `${INVENTORY_LABELS.viewWarehouse} ${code}` }),
  );
}

describe("stock levels", () => {
  it("shows every backend quantity as received, with no pager", async () => {
    await openFor("CUP-PP-500");
    const levels = await levelsRegion();
    const row = (await within(levels).findByText("HN01")).closest("tr");
    expect(row).not.toBeNull();
    // atp 330 is the backend's figure: not available − reserved (350 − 25).
    expect(
      within(row as HTMLElement)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["HN01", "423", "350", "25", "0", "330", INVENTORY_LABELS.viewWarehouse]);
    expect(within(levels).queryByLabelText(INVENTORY_LABELS.perPage)).toBeNull();
  });

  it("treats an unknown SKU's empty list as an empty state", async () => {
    await openFor("NO-SUCH-SKU", { levels: [] });
    expect(await screen.findByText(INVENTORY_LABELS.noStockLevels)).toBeInTheDocument();
  });

  it("shows the inventory error for a failed read", async () => {
    await openFor("CUP-PP-500", {
      levels: HttpResponse.json(
        { success: false, errorCode: "INTERNAL_ERROR", correlationId: "trace-1" },
        { status: 500 },
      ),
    });
    const levels = await levelsRegion();
    expect(await within(levels).findByText(INVENTORY_LABELS.loadError)).toBeInTheDocument();
    expect(within(levels).getByText(/trace-1/)).toBeInTheDocument();
  });
});

// ADR-0011 (BE, issue #305): stock is whole cartons — cartons are the main figure, units under them.
describe("carton figures", () => {
  const cartonLevels = OVERVIEW_LEVELS.map((level) =>
    level.warehouseCode === "HN01"
      ? {
          ...level,
          onHandCartons: 6,
          availableCartons: 3,
          reservedCartons: 2,
          allocatedCartons: 0,
          atpCartons: 2,
        }
      : level,
  );

  it("shows the counted cartons first, the units second, on levels, stock rows and holds", async () => {
    const user = await openFor("CUP-PP-500", {
      levels: cartonLevels,
      items: overviewPage(
        OVERVIEW_STOCK_ITEMS.map((item) => ({
          ...item,
          onHandCartons: 1,
          reservedCartons: 0,
          availableCartons: 1,
        })),
      ),
      reservations: overviewPage([{ ...OVERVIEW_RESERVATION, cartons: 1 }]),
    });
    const levels = await levelsRegion();
    const row = (await within(levels).findByText("HN01")).closest("tr");
    expect(
      within(row as HTMLElement)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual([
      "HN01",
      "6 thùng423 cái",
      "3 thùng350 cái",
      "2 thùng25 cái",
      "0 thùng0 cái",
      "2 thùng330 cái",
      INVENTORY_LABELS.viewWarehouse,
    ]);
    const holds = await region(INVENTORY_LABELS.reservationsTitle);
    const hold = (await within(holds).findByText(OVERVIEW_RESERVATION.orderNumber)).closest("tr");
    // Issue #286: cột "Đơn" hiện số đơn, không UUID đơn
    expect(within(holds).queryByText(OVERVIEW_RESERVATION.orderId)).not.toBeInTheDocument();
    expect(within(hold as HTMLElement).getByText("1 thùng")).toBeInTheDocument();
    expect(within(hold as HTMLElement).getByText("20 cái")).toBeInTheDocument();
    await openWarehouse(user, "HN01");
    const items = await region(new RegExp(INVENTORY_LABELS.stockItemsTitle));
    const stockRow = (await within(items).findByText("HN01-A01-02-B")).closest("tr");
    expect(
      within(stockRow as HTMLElement)
        .getAllByRole("cell")
        .slice(3, 6)
        .map((cell) => cell.textContent),
    ).toEqual(["1 thùng200 cái", "0 thùng0 cái", "1 thùng200 cái"]);
  });
});

describe("warehouse identity", () => {
  it("resolves the code through the directory: id to stock items, code to ATP", async () => {
    const user = await openFor("CUP-PP-500");
    await openWarehouse(user, "HN01");
    await waitFor(() => expect(sentTo(stockItemsPath)).toHaveLength(1));
    expect(Object.fromEntries(sentTo(stockItemsPath)[0]?.searchParams ?? [])).toEqual({
      sku: "CUP-PP-500",
      page: "0",
      size: "15",
      sort: "receivedAt,asc",
    });
    await waitFor(() => expect(sentTo("/inventory/stock-items/atp")).toHaveLength(1));
    expect(Object.fromEntries(sentTo("/inventory/stock-items/atp")[0]?.searchParams ?? [])).toEqual(
      { sku: "CUP-PP-500", warehouse: "HN01" },
    );
  });

  it("a code missing from the directory sends neither the stock-item nor the ATP read", async () => {
    const user = await openFor("CUP-PP-500");
    await openWarehouse(user, "HCM01");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      `${INVENTORY_LABELS.warehouseUnresolved}: HCM01`,
    );
    expect(sentTo("/inventory/warehouses")).toEqual([]);
    expect(sentTo("/inventory/stock-items/atp")).toEqual([]);
  });

  it("a directory that cannot be read invents no identity", async () => {
    const user = await openFor("CUP-PP-500", {
      directory: HttpResponse.json({ success: false, errorCode: "FORBIDDEN" }, { status: 403 }),
    });
    await openWarehouse(user, "HN01");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      INVENTORY_LABELS.directoryUnavailable,
    );
    expect(screen.getByText("HN01", { selector: "td" })).toBeInTheDocument();
    expect(sentTo("/inventory/warehouses")).toEqual([]);
    expect(sentTo("/inventory/stock-items/atp")).toEqual([]);
  });
});

describe("warehouse stock items", () => {
  it("keeps the server's row order and shows missing optional fields as a dash", async () => {
    // Deliberately not in receivedAt order: the page must not re-sort what the server returned.
    const reversed = [OVERVIEW_STOCK_ITEMS[1], OVERVIEW_STOCK_ITEMS[0]];
    const user = await openFor("CUP-PP-500", { items: overviewPage(reversed) });
    await openWarehouse(user, "HN01");
    const items = await region(/Tồn theo vị trí và lô/);
    const rows = await within(items).findAllByRole("row");
    expect(rows[1]).toHaveTextContent("HN01-A02-01-A");
    expect(rows[2]).toHaveTextContent("HN01-A01-02-B");
    expect(within(rows[1] as HTMLElement).getAllByText(INVENTORY_LABELS.missing)).toHaveLength(2);
  });

  it("pages on the server from zero and returns to the first page on a new page size", async () => {
    const user = await openFor("CUP-PP-500", {
      items: overviewPage(OVERVIEW_STOCK_ITEMS, {
        totalElements: 20,
        totalPages: 2,
        hasNext: true,
      }),
    });
    await openWarehouse(user, "HN01");
    const items = await region(/Tồn theo vị trí và lô/);
    await user.click(await within(items).findByRole("button", { name: INVENTORY_LABELS.next }));
    await waitFor(() => expect(sentTo(stockItemsPath).at(-1)?.searchParams.get("page")).toBe("1"));
    await pickOption(user, within(items).getByLabelText(INVENTORY_LABELS.perPage), "50");
    await waitFor(() =>
      expect(Object.fromEntries(sentTo(stockItemsPath).at(-1)?.searchParams ?? [])).toMatchObject({
        page: "0",
        size: "50",
      }),
    );
  });
});

describe("ATP", () => {
  it("renders zero as a value", async () => {
    const user = await openFor("CUP-PP-500", { atp: 0 });
    await openWarehouse(user, "HN01");
    const atp = await region(/ATP — có thể hứa bán/);
    expect(await within(atp).findByText("0")).toBeInTheDocument();
    expect(within(atp).getByText(INVENTORY_LABELS.atpZero)).toBeInTheDocument();
  });

  it("is never asked for before a warehouse is chosen", async () => {
    await openFor("CUP-PP-500");
    await levelsRegion();
    await screen.findByText("HN01");
    expect(sentTo("/inventory/stock-items/atp")).toEqual([]);
  });
});

describe("reservations", () => {
  it("shows the backend order id and dashes for omitted fields, and pages on the server", async () => {
    const user = await openFor("CUP-PP-500", {
      reservations: overviewPage([OVERVIEW_RESERVATION], {
        totalElements: 16,
        totalPages: 2,
        hasNext: true,
      }),
    });
    const holds = await region(INVENTORY_LABELS.reservationsTitle);
    const row = (await within(holds).findByText(OVERVIEW_RESERVATION.orderNumber)).closest("tr");
    expect(within(row as HTMLElement).getAllByText(INVENTORY_LABELS.missing)).toHaveLength(3);
    await user.click(within(holds).getByRole("button", { name: INVENTORY_LABELS.next }));
    await waitFor(() =>
      expect(sentTo("/inventory/reservations").at(-1)?.searchParams.get("page")).toBe("1"),
    );
  });

  it("offers the warehouse filter only once a warehouse is open, off by default", async () => {
    const user = await openFor("CUP-PP-500");
    const holds = await region(INVENTORY_LABELS.reservationsTitle);
    expect(within(holds).queryByRole("checkbox")).toBeNull();
    await openWarehouse(user, "HN01");
    const filter = await within(holds).findByRole("checkbox");
    expect(sentTo("/inventory/reservations").at(-1)?.searchParams.has("warehouse")).toBe(false);
    await user.click(filter);
    await waitFor(() =>
      expect(
        Object.fromEntries(sentTo("/inventory/reservations").at(-1)?.searchParams ?? []),
      ).toEqual({ sku: "CUP-PP-500", warehouse: "HN01", page: "0", size: "15" }),
    );
  });
});

describe("reservation warehouse filter lifecycle", () => {
  const HCM = {
    id: "0e380000-0000-4000-8000-0000000000a2",
    prefix: "HCM01",
    name: "Kho HCM",
    status: "ACTIVE",
  };
  const lastHolds = () =>
    Object.fromEntries(sentTo("/inventory/reservations").at(-1)?.searchParams ?? []);
  const paged = overviewPage([OVERVIEW_RESERVATION], {
    totalElements: 16,
    totalPages: 2,
    hasNext: true,
  });

  it("unticking drops the warehouse parameter again", async () => {
    const user = await openFor("CUP-PP-500");
    await openWarehouse(user, "HN01");
    const holds = await region(INVENTORY_LABELS.reservationsTitle);
    const filter = await within(holds).findByRole("checkbox");
    await user.click(filter);
    await waitFor(() => expect(lastHolds().warehouse).toBe("HN01"));
    await user.click(filter);
    await waitFor(() => expect(lastHolds()).toEqual({ sku: "CUP-PP-500", page: "0", size: "15" }));
  });

  it("opening another warehouse while narrowed follows it and returns to page 1", async () => {
    const user = await openFor("CUP-PP-500", {
      directory: { items: [OVERVIEW_WAREHOUSE, HCM] },
      reservations: paged,
    });
    await openWarehouse(user, "HN01");
    const holds = await region(INVENTORY_LABELS.reservationsTitle);
    await user.click(await within(holds).findByRole("checkbox"));
    await user.click(within(holds).getByRole("button", { name: INVENTORY_LABELS.next }));
    await waitFor(() => expect(lastHolds()).toMatchObject({ warehouse: "HN01", page: "1" }));
    await openWarehouse(user, "HCM01");
    await waitFor(() => expect(lastHolds()).toMatchObject({ warehouse: "HCM01", page: "0" }));
  });
});

describe("alerts", () => {
  // docs 20 BR-13: không có cảnh báo tồn nào — trang không đọc /inventory/alerts nữa.
  it("never requests stock alerts, for the SKU or for an open warehouse", async () => {
    const user = await openFor("CUP-PP-500");
    await openWarehouse(user, "HN01");
    await levelsRegion();
    // Kho đã mở: đọc tồn theo kho đã đi, vậy mà vẫn không có request cảnh báo nào.
    await waitFor(() => expect(sentTo(stockItemsPath)).toHaveLength(1));
    expect(sentTo("/inventory/alerts")).toHaveLength(0);
  });
});

it("invalid stock response shows a contract error rather than an empty result", async () => {
  await openFor("A", { levels: { items: [] } });
  expect(await screen.findByText(INVENTORY_MESSAGES.invalidContract)).toBeInTheDocument();
  expect(screen.queryByText(INVENTORY_LABELS.noStockLevels)).toBeNull();
});

it("unresolved warehouse codes cannot narrow reservation requests", async () => {
  const user = await openFor("CUP-PP-500");
  await openWarehouse(user, "HCM01");
  expect(await screen.findByRole("alert")).toHaveTextContent(INVENTORY_LABELS.warehouseUnresolved);
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(sentTo("/inventory/reservations").every((url) => !url.searchParams.has("warehouse"))).toBe(
    true,
  );
});

it("retries directory failure before permitting warehouse reads", async () => {
  const user = await openFor("CUP-PP-500", {
    directory: HttpResponse.json({ success: false }, { status: 500 }),
  });
  await openWarehouse(user, "HN01");
  expect(await screen.findByRole("alert")).toHaveTextContent(INVENTORY_LABELS.directoryUnavailable);
  expect(sentTo(stockItemsPath)).toHaveLength(0);
  server.use(...overviewHandlers());
  await user.click(screen.getByRole("button", { name: INVENTORY_LABELS.retry }));
  await waitFor(() => expect(sentTo(stockItemsPath)).toHaveLength(1));
});

describe("slots hidden during a cycle count (SCRUM-146)", () => {
  it("shows the badge instead of quantities for a masked row and numbers for the others", async () => {
    const masked = {
      stockItemId: "0e380000-0000-4000-8000-000000000009",
      sku: "CUP-PP-500",
      locationCode: "HN01-A03-01-A",
      status: "AVAILABLE",
      hiddenDuringCount: true,
    };
    const user = await openFor("CUP-PP-500", {
      items: overviewPage([...OVERVIEW_STOCK_ITEMS, masked]),
    });
    await openWarehouse(user, "HN01");
    const maskedRow = (await screen.findByText(masked.locationCode)).closest("tr");
    expect(maskedRow).not.toBeNull();
    expect(
      within(maskedRow as HTMLElement).getByText(INVENTORY_LABELS.hiddenDuringCount),
    ).toBeInTheDocument();
    expect(within(maskedRow as HTMLElement).queryByText(/^\d+$/)).toBeNull();
    const normalRow = screen.getByText("HN01-A02-01-A").closest("tr");
    expect(within(normalRow as HTMLElement).getAllByText("30").length).toBeGreaterThan(0);
    expect(screen.getAllByText(INVENTORY_LABELS.hiddenDuringCount)).toHaveLength(1);
  });
});

describe("tab Kho (fixedWarehouse)", () => {
  it("chỉ hiện dòng của kho, mở sẵn tồn theo vị trí của kho và giữ chỗ luôn lọc theo kho", async () => {
    await openFor("CUP-PP-500", {}, "HN01");
    const levels = await levelsRegion();
    expect(await within(levels).findByText("HN01", { selector: "td" })).toBeInTheDocument();
    expect(within(levels).queryByText("HCM01", { selector: "td" })).toBeNull();
    // Không cần bấm "Xem kho" — vị trí / lô và ATP của kho đọc ngay
    await waitFor(() => expect(sentTo(stockItemsPath)).toHaveLength(1));
    await waitFor(() =>
      expect(sentTo("/inventory/reservations").at(-1)?.searchParams.get("warehouse")).toBe("HN01"),
    );
    const holds = await region(INVENTORY_LABELS.reservationsTitle);
    expect(within(holds).queryByRole("checkbox")).toBeNull();
  });
});

describe("trạng thái hiện chữ tiếng Việt, không phải mã BE", () => {
  it("tồn AVAILABLE → 'Khả dụng', giữ chỗ HELD → 'Đang giữ'", async () => {
    const user = await openFor("CUP-PP-500");
    await openWarehouse(user, "HN01");
    const items = await region(/Tồn theo vị trí và lô/);
    expect(await within(items).findAllByText("Khả dụng")).not.toHaveLength(0);
    expect(within(items).queryByText("AVAILABLE")).toBeNull();
    const holds = await region(INVENTORY_LABELS.reservationsTitle);
    expect(await within(holds).findByText("Đang giữ")).toBeInTheDocument();
    expect(within(holds).queryByText("HELD")).toBeNull();
  });
});
