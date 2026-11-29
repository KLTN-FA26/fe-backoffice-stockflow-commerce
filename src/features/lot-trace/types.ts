import type { z } from "zod";

import type {
  lotBalanceSchema,
  lotHoldSchema,
  lotMovementSchema,
  lotOrderLegSchema,
  lotSchema,
  lotTraceSchema,
} from "./schemas";

export type Lot = z.infer<typeof lotSchema>;
export type LotBalance = z.infer<typeof lotBalanceSchema>;
export type LotHold = z.infer<typeof lotHoldSchema>;
export type LotOrderLeg = z.infer<typeof lotOrderLegSchema>;
export type LotTrace = z.infer<typeof lotTraceSchema>;
export type LotMovement = z.infer<typeof lotMovementSchema>;
