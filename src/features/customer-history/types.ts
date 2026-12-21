import type { z } from "zod";

import type {
  customerHistoryDtoSchema,
  customerHistoryMarginsDtoSchema,
  lastSoldSkuDtoSchema,
  saleDtoSchema,
  skuSalesDtoSchema,
} from "./schemas";

export type CustomerHistory = z.infer<typeof customerHistoryDtoSchema>;
export type LastSoldSku = z.infer<typeof lastSoldSkuDtoSchema>;
export type CustomerHistoryMargins = z.infer<typeof customerHistoryMarginsDtoSchema>;
export type SkuSales = z.infer<typeof skuSalesDtoSchema>;
export type Sale = z.infer<typeof saleDtoSchema>;
