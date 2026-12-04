/**
 * WF-04 #9 + #8: ở trạm kiểm thùng mã lô giao dẫn tới chi tiết lô (cần quyền đọc lô), và khe "Lập kế hoạch xếp xe"
 * nhận kho + các lô còn chờ xuất của phiên.
 */
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SHIPMENT_PERMISSIONS } from "@/constants";

import { apiSession } from "../__fixtures__/carton-check";
import { renderCartonCheckStation } from "../__fixtures__/carton-check-render";
import { IDENTITIES } from "../__fixtures__/render";
import { WAREHOUSE_ID } from "../__fixtures__/task";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const session = apiSession({
  shipments: [
    {
      shipmentId: "s-1",
      code: "SO-1-S1",
      status: "READY_TO_DISPATCH",
      packageCount: 1,
      partial: true,
    },
    { shipmentId: "s-2", code: "SO-1-S2", status: "HANDED_OVER", packageCount: 2, partial: false },
  ],
});
const withShipmentRead = {
  permissions: [...IDENTITIES.warehouseStaff.permissions, SHIPMENT_PERMISSIONS.read],
};

describe("CartonCheckStation — lô giao đã tạo", () => {
  it("đọc được lô → mã lô là link tới chi tiết lô", async () => {
    renderCartonCheckStation({ session, identity: withShipmentRead });
    const link = await screen.findByRole("link", { name: "SO-1-S1" });
    expect(link).toHaveAttribute("href", "/admin/shipments/s-1");
  });

  it("không có quyền đọc lô → mã lô là chữ, không link", async () => {
    renderCartonCheckStation({ session });
    expect((await screen.findAllByText("SO-1-S1")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: "SO-1-S1" })).toBeNull();
  });

  it("khe lập kế hoạch nhận kho và chỉ các lô đang chờ xuất", async () => {
    const planLoadSlot = vi.fn(() => <span>plan-slot</span>);
    renderCartonCheckStation({ session, planLoadSlot });
    expect(await screen.findByText("plan-slot")).toBeInTheDocument();
    expect(planLoadSlot).toHaveBeenLastCalledWith({
      warehouseId: WAREHOUSE_ID,
      shipments: [expect.objectContaining({ shipmentId: "s-1" })],
    });
  });
});
