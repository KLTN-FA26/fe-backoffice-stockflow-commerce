import type { z } from "zod";

import type { paymentScheduleQueueRowSchema } from "./schemas";

export type PaymentScheduleQueueRow = z.infer<typeof paymentScheduleQueueRowSchema>;
