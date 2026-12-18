/**
 * Kho xuất của đơn — luật gating (docs 17 §4.2 bước 2-3, BR-22; BE `Order#chooseShippingWarehouse`): chỉ đơn Đã xác nhận /
 * Đang chờ hàng; Sale (UPDATE) chọn được, quản lý kho (READ) chỉ xem, người không có mã nào không thấy gì.
 */
import { describe, expect, it } from "vitest";

import { ORDER_STATUSES } from "@/constants";

import {
  SHIPPING_WAREHOUSE_STATUSES,
  cartonTotals,
  defaultWarehouseId,
  holdOutcome,
  hasCapacityWarning,
  isWarehouseLocked,
  quotedWarehouseMismatch,
  recommendedStockSkipped,
  routeOrderNeedsWarehouse,
  shippingWarehouseControl,
} from "./shipping-warehouse-rules";
import {
  shippingCoverageSchema,
  shippingWarehouseOptionSchema,
  shippingWarehouseOptionsSchema,
} from "./shipping-warehouse-schemas";

import {
  apiCoverage,
  apiOption,
  apiOptions,
  SHIPPING_PERMISSION_SETS,
  WH_HCM,
  WH_HN,
} from "./__fixtures__/shipping-warehouse";

import type { PermissionCode } from "@/lib/auth";

const canOf = (codes: readonly PermissionCode[]) => (code: PermissionCode) => codes.includes(code);
const coverage = (...args: Parameters<typeof apiCoverage>) =>
  shippingCoverageSchema.parse(apiCoverage(...args));

describe("shippingWarehouseControl — trạng thái đơn × mã quyền", () => {
  it("Sale (READ + UPDATE) chọn được ở Đã xác nhận và Đang chờ hàng", () => {
    for (const status of ["Confirmed", "Awaiting Stock"] as const) {
      expect(
        shippingWarehouseControl({ status }, canOf(SHIPPING_PERMISSION_SETS.coordinator)),
      ).toEqual({
        canRead: true,
        canChoose: true,
      });
    }
  });

  it("quản lý kho (chỉ READ) thấy thẻ nhưng không chọn được", () => {
    expect(
      shippingWarehouseControl(
        { status: "Confirmed" },
        canOf(SHIPPING_PERMISSION_SETS.warehouseManager),
      ),
    ).toEqual({ canRead: true, canChoose: false });
  });

  it("chỉ có UPDATE (không READ) vẫn thấy thẻ để chọn", () => {
    const control = shippingWarehouseControl(
      { status: "Confirmed" },
      canOf(["sales-order-shipping-warehouses:UPDATE"]),
    );
    expect(control).toEqual({ canRead: true, canChoose: true });
  });

  it("không có mã kho xuất nào → không có thẻ", () => {
    expect(
      shippingWarehouseControl(
        { status: "Confirmed" },
        canOf(SHIPPING_PERMISSION_SETS.noShippingCodes),
      ),
    ).toBeNull();
  });

  it("mọi trạng thái khác (kể cả đã release, đang giữ, kết thúc) → không có thẻ, dù có đủ quyền", () => {
    const others = ORDER_STATUSES.filter((status) => !SHIPPING_WAREHOUSE_STATUSES.includes(status));
    expect(others.length).toBeGreaterThan(10);
    for (const status of others) {
      expect(
        shippingWarehouseControl({ status }, canOf(SHIPPING_PERMISSION_SETS.coordinator)),
      ).toBeNull();
    }
  });
});

describe("holdOutcome — kết quả giữ hàng sau khi chọn kho (17 §4.2 bước 3)", () => {
  it("đủ thùng → full; giữ k < N → partial; chưa giữ được thùng nào → none", () => {
    expect(
      holdOutcome(
        coverage([
          [8, 8],
          [4, 4],
        ]),
      ),
    ).toBe("full");
    expect(
      holdOutcome(
        coverage([
          [8, 8],
          [3, 4],
        ]),
      ),
    ).toBe("partial");
    expect(
      holdOutcome(
        coverage([
          [0, 8],
          [0, 4],
        ]),
      ),
    ).toBe("none");
  });

  it("cartonTotals cộng thùng cần / đã giữ / còn thiếu của mọi dòng", () => {
    expect(
      cartonTotals(
        coverage([
          [8, 8],
          [3, 4],
        ]).lines,
      ),
    ).toEqual({ cartons: 12, held: 11, short: 1 });
  });
});

describe("isWarehouseLocked — đã giữ hàng thì không đổi kho (BR-22)", () => {
  it("có kho + có thùng đã giữ → khoá; có kho nhưng chưa giữ gì → đổi được; chưa chọn / chưa biết → không khoá", () => {
    expect(
      isWarehouseLocked(
        coverage([
          [1, 8],
          [0, 4],
        ]),
      ),
    ).toBe(true);
    expect(
      isWarehouseLocked(
        coverage([
          [0, 8],
          [0, 4],
        ]),
      ),
    ).toBe(false);
    expect(
      isWarehouseLocked(
        coverage(
          [
            [0, 8],
            [0, 4],
          ],
          null,
        ),
      ),
    ).toBe(false);
    expect(isWarehouseLocked(undefined)).toBe(false);
  });
});

describe("chọn kho — kho gợi ý, xác nhận bỏ hàng có sẵn, cảnh báo sức chứa (KE-HOACH §5.1, HOP-DONG-API-1 §E5)", () => {
  const first = shippingWarehouseOptionSchema.parse(apiOption());
  const second = shippingWarehouseOptionSchema.parse(
    apiOption({ warehouseId: WH_HN, holdsEveryLine: false, availableCartons: 5 }),
  );
  const emptyFirst = shippingWarehouseOptionSchema.parse(
    apiOption({ holdsEveryLine: false, availableCartons: 0 }),
  );

  it("chọn sẵn kho đầu danh sách (thứ tự gợi ý của BE); đang đổi kho thì không chọn sẵn", () => {
    expect(defaultWarehouseId([first, second], null)).toBe(WH_HCM);
    expect(defaultWarehouseId([second], null)).toBe(WH_HN);
    expect(defaultWarehouseId([], null)).toBe("");
    expect(defaultWarehouseId([first, second], WH_HN)).toBe("");
  });

  it("chọn kho khác kho gợi ý khi kho gợi ý đang có hàng → cần xác nhận; kho gợi ý không có hàng / chọn đúng kho gợi ý → không hỏi", () => {
    expect(recommendedStockSkipped([first, second], WH_HN)?.warehouseId).toBe(WH_HCM);
    expect(recommendedStockSkipped([first, second], WH_HCM)).toBeNull();
    expect(recommendedStockSkipped([emptyFirst, second], WH_HN)).toBeNull();
    expect(recommendedStockSkipped([], WH_HN)).toBeNull();
  });

  it("quyết định 2026-12-06: kho báo giá còn trong danh sách được chọn sẵn và chọn nó không cần xác nhận; khác nó thì nhắc phí", () => {
    expect(defaultWarehouseId([first, second], null, WH_HN)).toBe(WH_HN);
    expect(defaultWarehouseId([first, second], null, "inactive")).toBe(WH_HCM);
    expect(defaultWarehouseId([first, second], WH_HN, WH_HN)).toBe("");
    expect(recommendedStockSkipped([first, second], WH_HN, WH_HN)).toBeNull();
    const quoted = { warehouseId: WH_HN, warehouseName: "Kho Hà Nội" };
    expect(quotedWarehouseMismatch(quoted, WH_HCM)).toBe("Kho Hà Nội");
    expect(quotedWarehouseMismatch(quoted, WH_HN)).toBeNull();
    expect(quotedWarehouseMismatch(quoted, "")).toBeNull();
    expect(quotedWarehouseMismatch(null, WH_HCM)).toBeNull();
  });

  it("một câu cảnh báo cho cả hai cờ sức chứa (BR-25)", () => {
    expect(hasCapacityWarning(first)).toBe(false);
    for (const flags of [
      { exceedsProjected: true },
      { exceedsIfAllApproved: true },
      { exceedsProjected: true, exceedsIfAllApproved: true },
    ])
      expect(hasCapacityWarning(shippingWarehouseOptionSchema.parse(apiOption(flags)))).toBe(true);
  });
});

describe("schema Options (§C-W W-1) — Sale không có số m³, changeLock", () => {
  it("BE bỏ bốn số m³ với người không có warehouse-capacity:READ → null, cờ cảnh báo vẫn còn", () => {
    const {
      projectedFreeM3: _p,
      pendingM3: _q,
      freeIfAllApprovedM3: _f,
      neededM3: _n,
      ...rest
    } = apiOption({ exceedsProjected: true });
    const option = shippingWarehouseOptionSchema.parse(rest);
    expect(option.projectedFreeM3 ?? null).toBeNull();
    expect(option.neededM3 ?? null).toBeNull();
    expect(option.exceedsProjected).toBe(true);
  });

  it("changeLock: bốn giá trị BE; BE cũ không gửi hoặc mã lạ → NONE", () => {
    for (const lock of ["NONE", "ORDER_STATUS", "STOCK_HELD", "PRODUCTION_ORDER_SENT"] as const)
      expect(
        shippingWarehouseOptionsSchema.parse({ ...apiOptions(), changeLock: lock }).changeLock,
      ).toBe(lock);
    expect(shippingWarehouseOptionsSchema.parse(apiOptions()).changeLock).toBe("NONE");
    expect(
      shippingWarehouseOptionsSchema.parse({ ...apiOptions(), changeLock: "SOMETHING_NEW" })
        .changeLock,
    ).toBe("NONE");
  });
});

describe("routeOrderNeedsWarehouse (HOP-DONG-API-L6 §F(2))", () => {
  it("chỉ đơn Đã xác nhận mà BE nói chưa có kho; đang tải / đã có kho / bước khác thì không", () => {
    expect(routeOrderNeedsWarehouse({ status: "Confirmed" }, null)).toBe(true);
    expect(routeOrderNeedsWarehouse({ status: "Confirmed" }, undefined)).toBe(false);
    expect(routeOrderNeedsWarehouse({ status: "Confirmed" }, "wh-1")).toBe(false);
    expect(routeOrderNeedsWarehouse({ status: "Awaiting Stock" }, null)).toBe(false);
  });
});
