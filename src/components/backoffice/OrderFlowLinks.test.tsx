/**
 * WF-04 UX-Q3: nút chuyển nhanh ở header chi tiết đơn — nối qua khe `flowSlot` bằng dữ liệu thật của BE
 * (`GET /fulfillment/tasks?orderId=`, `GET /fulfillment/shipments?orderId=`, ứng viên lập kế hoạch).
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
} from "@/constants";
import { apiTask, bePage, pickedTask } from "@/features/fulfillment/__fixtures__/task";
import { candidateFixture } from "@/features/load-planning/__fixtures__/plans";
import { mockOrderApiGet, renderOrderScreen } from "@/features/order/__fixtures__/render";
import { shipmentRow } from "@/features/shipping/__fixtures__/load";

import { OrderBatchFlowLinks } from "./OrderBatchFlowLinks";
import { OrderFlowLinks } from "./OrderFlowLinks";
import { PlanLoadLink } from "./PlanLoadLink";

import type { PermissionCode } from "@/lib/auth";
import type { OrderFlowSlotProps } from "@/features/order";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

/** Header của đơn gộp các đích vào nút split; ở đây chỉ vẽ lại thành danh sách link để kiểm dữ liệu. */
const HeaderLinks = (props: OrderFlowSlotProps) => (
  <OrderFlowLinks {...props}>
    {(links) =>
      links.length > 0 ? (
        <nav>
          {links.map((link) => (
            <a key={link.key} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
      ) : null
    }
  </OrderFlowLinks>
);

const FLOOR: PermissionCode[] = [
  FULFILLMENT_PICK_PERMISSIONS.viewPage,
  FULFILLMENT_PICK_PERMISSIONS.read,
  FULFILLMENT_PACKAGE_PERMISSIONS.viewPage,
  SHIPMENT_PERMISSIONS.read,
];
const PLANNER: PermissionCode[] = [
  ...FLOOR,
  LOAD_PLAN_PERMISSIONS.read,
  LOAD_PLAN_PERMISSIONS.create,
];
const task = (dto: Parameters<typeof apiTask>[0]) => ({
  warehouseCode: "HCM",
  taskNumber: "PK-20261201-0001",
  ...dto,
});

function routes(over: Record<string, () => unknown> = {}) {
  return {
    "/fulfillment/tasks": () => bePage([task(apiTask())]),
    "/fulfillment/shipments": () => bePage([]),
    "/fulfillment/load-plan-candidates": () => [],
    ...over,
  };
}

describe("OrderFlowLinks (header chi tiết đơn)", () => {
  it("đơn đang lấy hàng → nút mở nhiệm vụ lấy hàng, gọi BE theo orderId", async () => {
    const get = mockOrderApiGet(FLOOR, routes());
    renderOrderScreen(<HeaderLinks orderId="ord-1" status="Picking" />);
    const link = await screen.findByRole("link", {
      name: "Mở nhiệm vụ lấy hàng PK-20261201-0001",
    });
    expect(link.getAttribute("href")).toMatch(/^\/admin\/warehouse-map\/HCM\/picking\//);
    const call = get.mock.calls.find(([url]) => url === "/fulfillment/tasks");
    expect(call?.[1]).toMatchObject({ params: expect.objectContaining({ orderId: "ord-1" }) });
  });

  it("đã lấy xong → trạm kiểm thùng; lô chờ xuất chưa vào kế hoạch → lập kế hoạch điền sẵn, KHÔNG có link lô giao ở header", async () => {
    mockOrderApiGet(
      PLANNER,
      routes({
        "/fulfillment/tasks": () => bePage([task(pickedTask({ packStatus: "COMPLETED" }))]),
        "/fulfillment/shipments": () =>
          bePage([shipmentRow({ shipmentId: "shp-9", code: "SO-1-S1", warehouseId: "wh-1" })]),
        "/fulfillment/load-plan-candidates": () => [candidateFixture({ shipmentId: "shp-9" })],
      }),
    );
    renderOrderScreen(<HeaderLinks orderId="ord-1" status="Packed" />);
    expect(
      (await screen.findByRole("link", { name: "Lập kế hoạch xếp xe" })).getAttribute("href"),
    ).toBe("/admin/load-plans/create?warehouse=wh-1&shipment=shp-9");
    expect(screen.queryByRole("link", { name: /Mở lô giao/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Mở nhiệm vụ lấy hàng/ })).toBeNull();
  });

  it("không có quyền đọc nhiệm vụ / lô → không gọi API, không có nút", async () => {
    const get = mockOrderApiGet([], routes());
    renderOrderScreen(<HeaderLinks orderId="ord-1" status="Picking" />);
    await Promise.resolve();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(get.mock.calls.filter(([url]) => String(url).startsWith("/fulfillment"))).toEqual([]);
  });

  it("đơn chưa tới bước kho (đã xác nhận) → không gọi API", async () => {
    const get = mockOrderApiGet(FLOOR, routes());
    renderOrderScreen(<HeaderLinks orderId="ord-1" status="Confirmed" />);
    await Promise.resolve();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(get.mock.calls.filter(([url]) => String(url).startsWith("/fulfillment"))).toEqual([]);
  });

  it("API lỗi → không hiện nút và không báo lỗi", async () => {
    mockOrderApiGet(
      FLOOR,
      routes({
        "/fulfillment/tasks": () => {
          throw new Error("boom");
        },
      }),
    );
    renderOrderScreen(<HeaderLinks orderId="ord-1" status="Picking" />);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("PlanLoadLink (trạm kiểm thùng)", () => {
  const shipments = [{ shipmentId: "shp-9", code: "SO-1-S1" }];

  it("lô còn là ứng viên → nút điền sẵn kho + lô", async () => {
    mockOrderApiGet(
      PLANNER,
      routes({
        "/fulfillment/load-plan-candidates": () => [candidateFixture({ shipmentId: "shp-9" })],
      }),
    );
    renderOrderScreen(<PlanLoadLink warehouseId="wh-1" shipments={shipments} />);
    expect(
      (await screen.findByRole("link", { name: "Lập kế hoạch xếp xe" })).getAttribute("href"),
    ).toBe("/admin/load-plans/create?warehouse=wh-1&shipment=shp-9");
  });

  it("lô đã nằm trong kế hoạch (không còn ứng viên) → không có nút", async () => {
    mockOrderApiGet(PLANNER, routes());
    renderOrderScreen(<PlanLoadLink warehouseId="wh-1" shipments={shipments} />);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("link", { name: "Lập kế hoạch xếp xe" })).toBeNull();
  });

  it("thiếu quyền lập kế hoạch → không có nút", async () => {
    mockOrderApiGet(FLOOR, routes());
    renderOrderScreen(<PlanLoadLink warehouseId="wh-1" shipments={shipments} />);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("link", { name: "Lập kế hoạch xếp xe" })).toBeNull();
  });
});

describe("OrderBatchFlowLinks (thẻ từng đợt giao)", () => {
  const rows = [
    shipmentRow({
      shipmentId: "shp-1",
      code: "SO-1-S1",
      deliveryBatchId: "batch-1",
      loadId: "ld-1",
      loadCode: "LD-0001",
      loadPlanId: "lp-1",
      loadPlanCode: "LP-0001",
    }),
    shipmentRow({ shipmentId: "shp-2", code: "SO-1-S2", deliveryBatchId: "batch-2" }),
  ];

  it("nút chính là chuyến xe của đúng đợt; lô giao và kế hoạch nằm trong ▾", async () => {
    const user = userEvent.setup();
    mockOrderApiGet(PLANNER, routes({ "/fulfillment/shipments": () => bePage(rows) }));
    renderOrderScreen(
      <OrderBatchFlowLinks orderId="ord-1" status="Shipped" batchId="batch-1" batchSeq={1} />,
    );
    const main = await screen.findByRole("link", { name: "Chuyến xe LD-0001" });
    expect(main.getAttribute("href")).toBe("/admin/loads/ld-1");
    await user.click(screen.getByRole("button", { name: "Liên kết khác của đợt 1" }));
    expect(
      (await screen.findByRole("link", { name: "Lô giao SO-1-S1" })).getAttribute("href"),
    ).toBe("/admin/shipments/shp-1");
    expect(screen.getByRole("link", { name: "Kế hoạch LP-0001" }).getAttribute("href")).toBe(
      "/admin/load-plans/lp-1",
    );
    expect(screen.queryByRole("link", { name: /SO-1-S2/ })).toBeNull();
  });

  it("chưa có chuyến → nút chính là lô giao, không có ▾ khi chỉ còn một đích", async () => {
    mockOrderApiGet(PLANNER, routes({ "/fulfillment/shipments": () => bePage(rows) }));
    renderOrderScreen(
      <OrderBatchFlowLinks orderId="ord-1" status="Shipped" batchId="batch-2" batchSeq={2} />,
    );
    expect(
      (await screen.findByRole("link", { name: "Lô giao SO-1-S2" })).getAttribute("href"),
    ).toBe("/admin/shipments/shp-2");
    expect(screen.queryByRole("button", { name: "Liên kết khác của đợt 2" })).toBeNull();
  });

  it("đợt không có lô nào → không hiện gì", async () => {
    mockOrderApiGet(PLANNER, routes({ "/fulfillment/shipments": () => bePage(rows) }));
    renderOrderScreen(
      <OrderBatchFlowLinks orderId="ord-1" status="Shipped" batchId="batch-9" batchSeq={9} />,
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("thiếu quyền đọc lô → không gọi API, không hiện gì", async () => {
    const get = mockOrderApiGet([], routes());
    renderOrderScreen(
      <OrderBatchFlowLinks orderId="ord-1" status="Shipped" batchId="batch-1" batchSeq={1} />,
    );
    await Promise.resolve();
    expect(screen.queryByRole("link")).toBeNull();
    expect(get.mock.calls.filter(([url]) => String(url).startsWith("/fulfillment"))).toEqual([]);
  });
});
