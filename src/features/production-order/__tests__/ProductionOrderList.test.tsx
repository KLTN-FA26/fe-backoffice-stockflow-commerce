import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS, UI_LABELS } from "@/constants";
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";

import { ProductionOrderList } from "../components/ProductionOrderList";
import {
  bePage,
  PRODUCTION_ACTORS,
  productionOrder,
  WORKSHOP_ID,
  workshopDto,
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
      "/workshops": () => [workshopDto()],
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
  it("Điều phối sản xuất: danh sách không có nút Lập thứ hai — lập ở tab Cần lập đơn sản xuất", async () => {
    setup();
    await screen.findByRole("textbox", { name: L.searchPlaceholder });
    expect(screen.queryByRole("link", { name: new RegExp(L.drawUp) })).not.toBeInTheDocument();
  });

  it("Sales Manager (không có quyền lập) không thấy nút Lập", async () => {
    setup(PRODUCTION_ACTORS.salesManager);
    await screen.findByRole("textbox", { name: L.searchPlaceholder });
    expect(screen.queryByRole("link", { name: new RegExp(L.drawUp) })).not.toBeInTheDocument();
  });
});

describe("ProductionOrderList — xưởng (ADR-0023)", () => {
  it("Sale: có cột xưởng, không có nút lọc xưởng và không gọi danh sách xưởng (thiếu workshops:READ)", async () => {
    const row = productionOrder();
    const { get } = setup(PRODUCTION_ACTORS.sales, "", [row]);
    expect(await screen.findByText(row.code)).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: new RegExp(L.column.workshop) }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Xưởng In Minh Phát/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: `Lọc ${L.column.workshop}` }),
    ).not.toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === "/workshops")).toBe(false);
  });

  it("Điều phối sản xuất: lọc workshopId theo URL gửi lên BE", async () => {
    const row = productionOrder();
    const { get } = setup(PRODUCTION_ACTORS.coordinator, `?workshopId=${WORKSHOP_ID}`, [row]);
    expect(await screen.findByText(row.code)).toBeInTheDocument();
    expect(lastListParams(get)?.workshopId).toBe(WORKSHOP_ID);
  });

  it("đơn bù có nhãn cạnh mã", async () => {
    setup(PRODUCTION_ACTORS.coordinator, "", [productionOrder({ kind: "REPLACEMENT" })]);
    expect(await screen.findByText(PRODUCTION_LABELS.kind.REPLACEMENT)).toBeInTheDocument();
  });

  it("'Ẩn hiện cột' có cột xưởng", async () => {
    const user = userEvent.setup();
    const row = productionOrder();
    setup(PRODUCTION_ACTORS.coordinator, "", [row]);
    await screen.findByText(row.code);
    await user.click(screen.getByRole("button", { name: UI_LABELS.listToolbar.columns }));
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toContain(L.column.workshop);
  });
});
