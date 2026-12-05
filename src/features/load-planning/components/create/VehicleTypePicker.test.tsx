import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UI_LABELS } from "@/constants";
import { TooltipProvider } from "@/components/ui/tooltip";

import { VehicleTypePicker } from "./VehicleTypePicker";

import type { VehicleTypeOption } from "@/features/load-planning/plan-types";

const L = UI_LABELS.loadPlan.createForm;

const option = (
  code: string,
  name: string,
  kind: string,
  payload: number,
  l: number,
  w: number,
  h: number,
): VehicleTypeOption =>
  ({
    vehicleTypeId: `id-${code}`,
    code,
    name,
    kind,
    innerLengthMm: l,
    innerWidthMm: w,
    innerHeightMm: h,
    maxPayloadKg: payload,
    availableCount: 10,
    status: "ACTIVE",
  }) as VehicleTypeOption;

const PICKUP = option("PICKUP", "Pickup truck", "PICKUP", 800, 1500, 1140, 500);
const T125 = option("TRUCK-1T25", "Box truck 1.25 t", "TRUCK", 1250, 3100, 1600, 1600);

function renderPicker(load?: { weightKg: number; volumeMm3: number }, recommended?: Set<string>) {
  return render(
    <TooltipProvider>
      <VehicleTypePicker
        types={[PICKUP, T125]}
        loading={false}
        failed={false}
        selected={new Set()}
        onToggle={() => undefined}
        load={load}
        recommendedCodes={recommended}
      />
    </TooltipProvider>,
  );
}

const card = (name: string) =>
  screen.getByRole("checkbox", { name }).closest("label") as HTMLElement;

describe("VehicleTypePicker", () => {
  it("shows inner size, volume and payload on each card and no fleet count", () => {
    renderPicker();
    expect(
      within(card("Pickup truck")).getByText("1,5 × 1,1 × 0,5 m = 0,9 m³ · 800 kg"),
    ).toBeTruthy();
    expect(screen.queryByText(/\d+ xe$/)).toBeNull();
  });

  it("shows no fill line before any load is chosen", () => {
    renderPicker();
    expect(screen.queryByText(/lấp đầy/)).toBeNull();
    expect(screen.queryByText(L.recommended)).toBeNull();
  });

  it("shows fill % when one vehicle fits and the vehicle count when it does not", () => {
    // 600 kg, 0,5 m³: pickup 600/800 = 75 %; 1,25 t truck 48 %
    renderPicker({ weightKg: 600, volumeMm3: 500_000_000 });
    expect(within(card("Pickup truck")).getByText(L.fitOne("75"))).toBeTruthy();
    expect(within(card("Box truck 1.25 t")).getByText(L.fitOne("48"))).toBeTruthy();
    expect(within(card("Pickup truck")).getByRole("img", { name: L.fitFillAria(75) })).toBeTruthy();
  });

  it("says how many vehicles of this type are needed when one is not enough", () => {
    renderPicker({ weightKg: 2000, volumeMm3: 1_000_000_000 });
    expect(within(card("Pickup truck")).getByText(L.needVehicles(3))).toBeTruthy();
    expect(within(card("Box truck 1.25 t")).getByText(L.needVehicles(2))).toBeTruthy();
  });

  it("marks the smallest type that fits as recommended when there is no estimate", () => {
    renderPicker({ weightKg: 600, volumeMm3: 500_000_000 });
    expect(within(card("Pickup truck")).getByText(L.recommended)).toBeTruthy();
    expect(within(card("Box truck 1.25 t")).queryByText(L.recommended)).toBeNull();
  });

  it("keeps the estimate-based recommendation instead of the smallest fit", () => {
    renderPicker({ weightKg: 600, volumeMm3: 500_000_000 }, new Set(["TRUCK-1T25"]));
    expect(within(card("Box truck 1.25 t")).getByText(L.recommended)).toBeTruthy();
    expect(within(card("Pickup truck")).queryByText(L.recommended)).toBeNull();
  });
});
