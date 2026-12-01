/**
 * VC-13 (HOP-DONG-API §1.11): khi tắt ghép đơn, chọn một lô thì lô khác khách / địa chỉ bị khoá và dòng nói vì sao; bật
 * ghép đơn thì như trước.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FREIGHT_CONSOLIDATION_LABELS as FC } from "@/constants/labels-freight";
import { beCandidateShipmentSchema } from "@/features/load-planning/plan-schemas";

import { ShipmentPicker } from "./ShipmentPicker";

import type { CandidateShipment } from "@/features/load-planning/plan-types";

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const candidate = (code: string, deliveryKey: string, customerName: string): CandidateShipment =>
  beCandidateShipmentSchema.parse({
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

function renderPicker(consolidationAllowed: boolean | null) {
  render(
    <ShipmentPicker
      warehouseId="wh-1"
      candidates={[A1, A2, B1]}
      loading={false}
      failed={null}
      selected={new Set([A1.shipmentId])}
      onToggle={vi.fn()}
      onSetAll={vi.fn()}
      consolidationAllowed={consolidationAllowed}
    />,
  );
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

  it("bật: không khoá, không báo", () => {
    renderPicker(true);
    expect(screen.queryByText(FC.offNotice)).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /B1/ })).toBeEnabled();
  });
});
