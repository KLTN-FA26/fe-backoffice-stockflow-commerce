import { describe, expect, it } from "vitest";

import {
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
} from "@/constants";
import { apiTask, pickedTask } from "@/features/fulfillment/__fixtures__/task";
import { toFulfillmentTask } from "@/features/fulfillment/api";
import { shipmentRow } from "@/features/shipping/__fixtures__/load";

import { buildOrderFlowLinks } from "./order-flow-links";

import type { PermissionCode } from "@/lib/auth";
import type { FulfillmentTaskApiDto } from "@/features/fulfillment/types";

const ALL: PermissionCode[] = [
  FULFILLMENT_PICK_PERMISSIONS.viewPage,
  FULFILLMENT_PACKAGE_PERMISSIONS.viewPage,
  SHIPMENT_PERMISSIONS.read,
  LOAD_PLAN_PERMISSIONS.read,
  LOAD_PLAN_PERMISSIONS.create,
];
const canOf = (perms: readonly PermissionCode[]) => (code: PermissionCode) => perms.includes(code);
const task = (dto: FulfillmentTaskApiDto) =>
  toFulfillmentTask({ warehouseCode: "HCM", taskNumber: "PK-20261201-0001", ...dto });

function build(
  parts: Partial<Parameters<typeof buildOrderFlowLinks>[0]> & { perms?: readonly PermissionCode[] },
) {
  return buildOrderFlowLinks({
    tasks: [],
    shipments: [],
    unplannedShipmentIds: new Set(),
    can: canOf(parts.perms ?? ALL),
    ...parts,
  });
}

describe("buildOrderFlowLinks", () => {
  it("nhiệm vụ chưa lấy xong → chỉ nút nhiệm vụ lấy hàng, link trong tab kho của nhiệm vụ", () => {
    const links = build({ tasks: [task(apiTask())] });
    expect(links).toEqual([
      expect.objectContaining({
        label: "Mở nhiệm vụ lấy hàng PK-20261201-0001",
        href: expect.stringMatching(/^\/admin\/warehouse-map\/HCM\/picking\//),
      }),
    ]);
  });

  it("lấy xong, chưa kiểm xong → trạm kiểm thùng; kiểm xong → không còn nút của nhiệm vụ", () => {
    const picked = build({ tasks: [task(pickedTask({ packStatus: "IN_PROGRESS" }))] });
    expect(picked.map((l) => l.label)).toEqual(["Mở trạm kiểm thùng"]);
    expect(picked[0]?.href).toMatch(/\/HCM\/packing\//);
    expect(build({ tasks: [task(pickedTask({ packStatus: "COMPLETED" }))] })).toEqual([]);
  });

  it("nhiều nhiệm vụ (nhiều đợt giao) → một nút mỗi nhiệm vụ, kèm mã", () => {
    const links = build({
      tasks: [
        task(apiTask({ taskId: "t1", taskNumber: "PK-1" })),
        task(pickedTask({ taskId: "t2", taskNumber: "PK-2" })),
      ],
    });
    expect(links.map((l) => l.label)).toEqual([
      "Mở nhiệm vụ lấy hàng PK-1",
      "Mở trạm kiểm thùng PK-2",
    ]);
  });

  it("thiếu quyền mở màn nào thì không có nút của màn đó", () => {
    const tasks = [task(apiTask()), task(pickedTask({ taskId: "t2", taskNumber: "PK-2" }))];
    expect(build({ tasks, perms: [] })).toEqual([]);
    expect(build({ tasks, perms: [FULFILLMENT_PACKAGE_PERMISSIONS.viewPage] })).toHaveLength(1);
  });

  it("nhiệm vụ không có mã kho → không có link (không đoán đích)", () => {
    expect(build({ tasks: [toFulfillmentTask(apiTask())] })).toEqual([]);
  });

  it("lô chờ xuất chưa vào kế hoạch → mở lô + lập kế hoạch điền sẵn kho và lô", () => {
    const links = build({
      shipments: [shipmentRow({ shipmentId: "s1", code: "SO-1-S1", warehouseId: "w1" })],
      unplannedShipmentIds: new Set(["s1"]),
    });
    expect(links.map((l) => l.label)).toEqual(["Mở lô giao SO-1-S1", "Lập kế hoạch xếp xe"]);
    expect(links[0]?.href).toBe("/admin/shipments/s1");
    expect(links[1]?.href).toBe("/admin/load-plans/create?warehouse=w1&shipment=s1");
  });

  it("lô đã nằm trong kế hoạch → không có nút lập kế hoạch, có nút mở kế hoạch (cần quyền đọc kế hoạch)", () => {
    const shipments = [shipmentRow({ loadPlanId: "lp1", loadPlanCode: "LP-20261202-0001" })];
    const links = build({ shipments, unplannedShipmentIds: new Set() });
    expect(links.map((l) => l.label)).toEqual([
      "Mở lô giao SO-1-S1",
      "Mở kế hoạch xếp xe LP-20261202-0001",
    ]);
    expect(links[1]?.href).toBe("/admin/load-plans/lp1");
    const noPlanRead = build({
      shipments,
      perms: [SHIPMENT_PERMISSIONS.read],
    });
    expect(noPlanRead.map((l) => l.label)).toEqual(["Mở lô giao SO-1-S1"]);
  });

  it("lô đã lên chuyến → thêm nút mở chuyến xe; lô đã huỷ bị bỏ", () => {
    const links = build({
      shipments: [
        shipmentRow({ status: "HANDED_OVER", loadId: "l1", loadCode: "LD-20261201-0001" }),
        shipmentRow({ shipmentId: "s2", code: "SO-1-S2", status: "CANCELLED" }),
      ],
    });
    expect(links.map((l) => l.label)).toEqual([
      "Mở lô giao SO-1-S1",
      "Mở chuyến xe LD-20261201-0001",
    ]);
    expect(links[1]?.href).toBe("/admin/loads/l1");
  });

  it("thiếu quyền lập kế hoạch → không có nút lập kế hoạch, vẫn mở được lô", () => {
    const links = build({
      shipments: [shipmentRow()],
      unplannedShipmentIds: new Set(["shp-1"]),
      perms: [SHIPMENT_PERMISSIONS.read],
    });
    expect(links.map((l) => l.label)).toEqual(["Mở lô giao SO-1-S1"]);
  });
});
