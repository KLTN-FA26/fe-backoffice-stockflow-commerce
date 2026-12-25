"use client";

import { ORDER_SHIPPING_WAREHOUSE_LABELS } from "@/constants";
import { usePrintMethodNames } from "@/lib/references/print-method-names";
import { CodeText } from "@/components/shared/CodeText";

import { unprintableText } from "../../shipping-warehouse-rules";

import type { ShippingWarehouseOption } from "../../shipping-warehouse-schemas";

const L = ORDER_SHIPPING_WAREHOUSE_LABELS.dialog;

/** Vì sao kho không in được cả đơn (ADR-0023): chưa có xưởng đang dùng, hoặc các dòng không xưởng nào của kho in được. */
export function CannotPrint({ option }: { option: ShippingWarehouseOption }) {
  const { nameOf } = usePrintMethodNames();
  if (option.printsEveryLine) return null;
  return (
    <span className="text-danger block text-xs">
      {option.workshops.length === 0
        ? L.noWorkshop
        : L.cannotPrint(unprintableText(option.unprintableLines, nameOf))}
    </span>
  );
}

/** Xưởng đang dùng của kho và SKU của đơn có khuôn đang nằm ở đó (in nơi khác thì phải chuyển hoặc làm lại khuôn). */
export function PrintingDetails({ option }: { option: ShippingWarehouseOption }) {
  const rows = [
    [L.workshops, option.workshops.map((workshop) => workshop.workshopName).join(", ")],
    [L.plates, option.plateSkus.join(", ")],
  ].filter((row): row is [string, string] => !!row[1]);
  return rows.map(([label, value]) => (
    <p key={label} className="text-ink-secondary">
      {label}:{" "}
      <span className="text-ink-primary">
        <CodeText>{value}</CodeText>
      </span>
    </p>
  ));
}
