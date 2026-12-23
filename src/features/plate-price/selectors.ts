import {
  PLATE_PRICE_CHANGE_ACTION_LABELS,
  PLATE_PRICE_LABELS as L,
} from "@/constants/labels-plate-price";

import { formatMoney } from "@/lib/format/money";

import type {
  PlatePrice,
  PlatePriceChange,
  PlatePriceList,
  PlatePriceRow,
  PricedRow,
} from "./types";

const priceOf = (price: PlatePrice | null) => ({
  price,
  unitPrice: price?.unitPrice ?? null,
  updatedByName: price?.updatedByName ?? null,
  updatedAt: price?.updatedAt ?? null,
});

/** One line per method, then one per product type with a price of its own, in the BE's order. */
export const platePriceRows = (list: PlatePriceList): PlatePriceRow[] =>
  list.methods.flatMap((method) => {
    const base = {
      methodCode: method.code,
      methodName: method.name,
      active: method.status !== "INACTIVE",
    };
    return [
      {
        ...base,
        key: method.code,
        productTypeId: null,
        productTypeName: L.allTypes,
        waitingSets: method.waitingSets,
        ...priceOf(method.general),
      },
      ...method.byProductType.map((own) => ({
        ...base,
        key: `${method.code}:${own.productTypeId}`,
        productTypeId: own.productTypeId,
        productTypeName: own.productTypeName,
        waitingSets: 0,
        ...priceOf(own),
      })),
    ];
  });

export const isPriced = (row: PlatePriceRow): row is PricedRow => row.price !== null;

/** Product types in use that still follow the method's general price. */
export function freeProductTypes(list: PlatePriceList, methodCode: string) {
  const priced = new Set(
    list.methods
      .find((method) => method.code === methodCode)
      ?.byProductType.map((own) => own.productTypeId),
  );
  return list.productTypes.filter((type) => type.status !== "INACTIVE" && !priced.has(type.id));
}

/** "In flexo", or "In flexo · Ly giấy trắng" for a product type's own price. */
export const platePriceName = (
  row: Pick<PlatePriceRow, "methodName" | "productTypeId" | "productTypeName">,
) => (row.productTypeId === null ? row.methodName : `${row.methodName} · ${row.productTypeName}`);

/** Sets still counted as waiting although their method has a price. */
export const beingPriced = (list: PlatePriceList) =>
  list.methods.some((method) => method.general !== null && method.waitingSets > 0);

export const changeActionLabel = (change: PlatePriceChange) =>
  change.action === "UNKNOWN" ? L.unknown : PLATE_PRICE_CHANGE_ACTION_LABELS[change.action];

export const moneyOrDash = (value: number | null) =>
  value === null ? L.unknown : formatMoney(value, "VND");
