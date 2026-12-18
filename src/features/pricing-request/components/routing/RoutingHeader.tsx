"use client";

import { PRICING_ROUTE_LABELS as R } from "@/constants/labels-pricing-request-form";
import { formatNumber } from "@/lib/format";

import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";

import { comboText, warehouseOptions } from "./route-options";

import type { RoutingView } from "../../types";

const WAREHOUSE_TEXT = comboText(
  R.warehouse,
  R.warehousePick,
  R.warehouseSearch,
  R.warehouseUnknown,
);

/** What the form starts from: the route in force, else the previous request's route as a prefill, else nothing. */
export function initialRouting(view: RoutingView) {
  const current = view.currentRoute;
  const prefill = view.prefill;
  return {
    warehouseId: current?.warehouse.id ?? prefill?.warehouseId ?? "",
    productionNote: current?.productionNote ?? "",
    producers: Object.fromEntries(
      view.lines.map((line) => [
        line.lineId,
        current?.lines.find((routed) => routed.lineId === line.lineId)?.producer?.id ??
          prefill?.producerBySku[line.sku] ??
          "",
      ]),
    ) as Record<string, string>,
  };
}

/** The request's size and destination, and the one warehouse it ships from. */
export function RoutingHeader({
  view,
  warehouseId,
  error,
  onWarehouse,
}: {
  view: RoutingView;
  warehouseId: string;
  error?: string;
  onWarehouse: (warehouseId: string) => void;
}) {
  const options = warehouseOptions(view.warehouses);
  return (
    <DetailPanel
      title={R.pageTitle}
      description={view.prefill ? R.prefill(view.prefill.fromRequestNumber) : undefined}
    >
      <FactGrid>
        <Fact label={R.facts.cartons} mono>
          {formatNumber(view.totalCartons)}
        </Fact>
        <Fact label={R.facts.volume} mono>
          {view.totalVolumeM3 == null ? "—" : formatNumber(view.totalVolumeM3)}
        </Fact>
        <Fact label={R.facts.deliverTo}>{view.deliveryAddress.label}</Fact>
        {view.belowMoqNote && <Fact label={R.facts.belowMoqNote}>{view.belowMoqNote}</Fact>}
      </FactGrid>
      <FormField
        id="route-warehouse"
        label={R.warehouse}
        required
        error={error}
        className="mt-4 max-w-md"
      >
        <OptionCombobox
          id="route-warehouse"
          text={WAREHOUSE_TEXT}
          displayValue={options.find((option) => option.value === warehouseId)?.label ?? ""}
          options={options}
          hasError={!!error}
          onSelect={onWarehouse}
          openOnClick
        />
      </FormField>
    </DetailPanel>
  );
}
