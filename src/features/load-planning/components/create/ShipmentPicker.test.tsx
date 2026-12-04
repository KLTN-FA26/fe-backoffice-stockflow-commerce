/**
 * VC-13 (HOP-DONG-API §1.11): khi tắt ghép đơn, chọn một lô thì lô khác khách / địa chỉ bị khoá và dòng nói vì sao; bật
 * ghép đơn thì như trước.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FREIGHT_CONSOLIDATION_LABELS as FC } from "@/constants/labels-freight";
import { beCandidateShipmentSchema } from "@/features/load-planning/plan-choice-schemas";

import { ShipmentPicker } from "./ShipmentPicker";

import type { CandidateShipment } from "@/features/load-planning/plan-types";

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const candidate = (
  code: string,
  deliveryKey: string,
  customerName: string,
  ridesWithShipmentIds: string[] = [],
): CandidateShipment =>
  beCandidateShipmentSchema.parse({
    ridesWithShipmentIds,
    shipmentId: `shp-${code}`,
    code,
    orderId: `o-${code}`,
    orderNumber: `SO-${code}`,
    allowPartialShipment: false,
    readyAt: "2026-12-01T02:00:00Z",
    packageCount: 10,
    packagesInOtherPlans: 0,
    customerName,
    customerId: `cus-${customerName}`,
    deliveryKey,
    deliveryAddressLine: `${deliveryKey}, Phường Bến Nghé, TP.HCM`,
    weightKg: 100,
    volumeMm3: 1_000_000_000,
    packages: [],
  });

const A1 = candidate("A1", "12 Lê Lợi", "An Phát");
const A2 = candidate("A2", "12 Lê Lợi", "An Phát");
const B1 = candidate("B1", "5 Hai Bà Trưng", "Bình Minh");

function renderPicker(
  consolidationAllowed: boolean | null,
  candidates: readonly CandidateShipment[] = [A1, A2, B1],
  selected: readonly string[] = [A1.shipmentId],
) {
  const onToggle = vi.fn();
  const onSetAll = vi.fn();
  render(
    <ShipmentPicker
      warehouseId="wh-1"
      candidates={candidates}
      loading={false}
      failed={null}
      selected={new Set(selected)}
      onToggle={onToggle}
      onSetAll={onSetAll}
      consolidationAllowed={consolidationAllowed}
    />,
  );
  return { onToggle, onSetAll };
}

describe("ShipmentPicker — công tắc ghép đơn", () => {
  it("tắt: báo luật; lô khác địa chỉ bị khoá kèm lý do; lô cùng khách cùng địa chỉ vẫn chọn được; có cột địa chỉ giao", () => {
    renderPicker(false);
    expect(screen.getByText(FC.offNotice)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /B1/ })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /B1/ })).toHaveAccessibleDescription(
      FC.otherDelivery,
    );
    expect(screen.getByRole("checkbox", { name: /A2/ })).toBeEnabled();
    expect(screen.getByRole("columnheader", { name: FC.address })).toBeInTheDocument();
  });

  it("the delivery address wraps inside its cell instead of running over the next column (VEH-FIX-0303)", () => {
    renderPicker(true);
    const address = screen.getAllByText(/12 Lê Lợi, Phường Bến Nghé/)[0].closest("td");
    expect(address).toHaveClass("max-w-64", "whitespace-normal", "break-words");
    // Any width-capped cell must wrap or truncate, otherwise its text spills over the cell to its right
    for (const cell of document.querySelectorAll("td[class*='max-w-']"))
      expect(cell.className).toMatch(/whitespace-normal|truncate/);
  });

  it("bật: không khoá, không báo", () => {
    renderPicker(true);
    expect(screen.queryByText(FC.offNotice)).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /B1/ })).toBeEnabled();
  });
});

describe("ShipmentPicker — lô đi cùng (D58 §2.H) cùng công tắc ghép đơn (VC-13)", () => {
  // Hàng giao lại R của đơn An Phát đi cùng đợt D (cùng đơn → cùng địa chỉ)
  const R = candidate("R1", "12 Lê Lợi", "An Phát", ["shp-D1"]);
  const D = candidate("D1", "12 Lê Lợi", "An Phát", ["shp-R1"]);

  it("tắt ghép đơn: chọn lô có cờ đi cùng → chọn luôn lô đi cùng cùng địa chỉ; huy hiệu 'Đi cùng' vẫn hiện", async () => {
    const user = userEvent.setup();
    const { onSetAll } = renderPicker(false, [R, D, B1], []);
    expect(screen.getAllByText(/D1/).length).toBeGreaterThan(1);
    await user.click(screen.getByRole("checkbox", { name: /R1/ }));
    expect(onSetAll).toHaveBeenCalledWith(["shp-R1", "shp-D1"]);
  });

  it("lô đi cùng khác địa chỉ (bất thường) không được tự thêm — chỉ chọn lô vừa bấm, cảnh báo thiếu lô đi cùng nói tiếp", async () => {
    const user = userEvent.setup();
    const Rx = candidate("R2", "12 Lê Lợi", "An Phát", ["shp-X1"]);
    const X = candidate("X1", "99 Trần Phú", "An Phát");
    const { onToggle, onSetAll } = renderPicker(false, [Rx, X], []);
    await user.click(screen.getByRole("checkbox", { name: /R2/ }));
    expect(onToggle).toHaveBeenCalledWith("shp-R2");
    expect(onSetAll).not.toHaveBeenCalled();
  });

  it("'Chọn tất cả' khi tắt ghép đơn chỉ lấy lô cùng khoá giao", async () => {
    const user = userEvent.setup();
    const { onSetAll } = renderPicker(false, [A1, A2, B1], []);
    await user.click(screen.getByRole("button", { name: /Chọn tất cả/ }));
    expect(onSetAll).toHaveBeenCalledWith([A1.shipmentId, A2.shipmentId]);
  });
});
