import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, PRODUCTION_LABELS } from "@/constants";
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";

import { ProductionOrderList } from "../components/ProductionOrderList";
import {
  bePage,
  PRODUCER_ID,
  PRODUCTION_ACTORS,
  producerDto,
  productionOrder,
} from "../__fixtures__/production-order";

const L = PRODUCTION_LABELS.order;

function setup(
  permissions = PRODUCTION_ACTORS.coordinator,
  searchParams = "",
  rows: unknown[] = [],
) {
  const spies = mockProductionApi(permissions, {
    get: {
      "/production-orders": () => bePage(rows),
      "/producers": () => bePage([producerDto]),
    },
  });
  renderProductionScreen(<ProductionOrderList />, "u-test", searchParams);
  return spies;
}

const lastListParams = (get: ReturnType<typeof setup>["get"]) =>
  (
    get.mock.calls.filter(([url]) => url === "/production-orders").at(-1)?.[1] as
      { params?: Record<string, unknown> } | undefined
  )?.params;

afterEach(() => vi.restoreAllMocks());

describe("ProductionOrderList — nút Lập Đơn sản xuất (docs 17 §4.3 bước 6)", () => {
  it("Điều phối sản xuất: nút Lập dẫn sang tab Cần lập của lịch, không còn trang lập riêng", async () => {
    setup();
    const link = await screen.findByRole("link", { name: new RegExp(L.drawUp) });
    expect(link).toHaveAttribute("href", ADMIN_ROUTES.productionScheduleDrawUp);
  });

  it("Sales Manager (không có quyền lập) không thấy nút Lập", async () => {
    setup(PRODUCTION_ACTORS.salesManager);
    await screen.findByRole("textbox", { name: L.searchPlaceholder });
    expect(screen.queryByRole("link", { name: new RegExp(L.drawUp) })).not.toBeInTheDocument();
  });
});

describe("ProductionOrderList — đơn vị sản xuất theo production-dispatch:READ (HOP-DONG-API-1 §C-G G-2)", () => {
  it("Sale: không cột đơn vị sản xuất, producerId trên URL không gửi lên BE (BE trả 403)", async () => {
    const row = productionOrder({ producerId: null, producerName: null, producerCode: null });
    const { get } = setup(PRODUCTION_ACTORS.sales, `?producerId=${PRODUCER_ID}`, [row]);
    expect(await screen.findByText(row.code)).toBeInTheDocument();
    expect(
      screen.queryByRole("columnheader", { name: new RegExp(L.column.producer) }),
    ).not.toBeInTheDocument();
    expect(lastListParams(get)?.producerId).toBeUndefined();
  });

  it("Điều phối sản xuất: có cột đơn vị sản xuất và lọc producerId theo URL", async () => {
    const row = productionOrder({ producerName: "In Minh Phát", producerCode: "IN-MINHPHAT" });
    const { get } = setup(PRODUCTION_ACTORS.coordinator, `?producerId=${PRODUCER_ID}`, [row]);
    expect(
      await screen.findByRole("columnheader", { name: new RegExp(L.column.producer) }),
    ).toBeInTheDocument();
    expect(lastListParams(get)?.producerId).toBe(PRODUCER_ID);
  });
});
