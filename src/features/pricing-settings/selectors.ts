import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import type { PlateFee } from "./types";

export const plateProduct = (row: PlateFee) =>
  row.productId === null ? L.allProducts : (row.productName ?? row.productCode ?? L.productUnknown);
