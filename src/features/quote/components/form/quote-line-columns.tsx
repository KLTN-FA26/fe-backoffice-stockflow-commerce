import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { PRICE_CHECK_LABELS as C } from "@/constants/labels-quote-price-check";

import { RequiredMark } from "@/components/shared/FormField";

import type { DocumentTableColumn } from "@/components/shared/DocumentTable";

/**
 * Columns of the goods and fees of a quote being priced. The name takes what the others leave and wraps; every figure
 * column is as wide as its longest figure, so nothing scrolls sideways from 1366 px up (owner 06/12/2026).
 */
export const QUOTE_LINE_COLUMNS: readonly DocumentTableColumn[] = [
  { key: "no", label: D.columns.no, width: "w-11" },
  { key: "item", label: D.columns.item },
  { key: "quantity", label: D.columns.quantity, width: "w-28", align: "right" },
  {
    key: "price",
    // EditQuote (HOP-DONG-API 2026-12-18 §6.2): every line carries one carton price.
    label: (
      <>
        {D.columns.price} <RequiredMark />
      </>
    ),
    width: "w-44",
    align: "right",
  },
  { key: "floor", label: C.floor, width: "w-30", align: "right" },
  { key: "suggested", label: C.suggested, width: "w-38", align: "right" },
  { key: "tax", label: D.columns.tax, width: "w-22", align: "right" },
  { key: "amount", label: D.columns.amount, width: "w-38", align: "right" },
];
