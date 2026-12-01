import type { z } from "zod";
import type {
  freightOverrunApproveFormSchema,
  freightOverrunApproveInputSchema,
  freightOverrunRejectFormSchema,
  freightOverrunRejectInputSchema,
} from "./schemas";

export type { FreightOverrunReview, FreightOverrunReviewReadStatus } from "@/lib/domain/freight";
export type FreightOverrunApproveBody = z.input<typeof freightOverrunApproveInputSchema>;
export type FreightOverrunRejectBody = z.input<typeof freightOverrunRejectInputSchema>;
export type FreightOverrunApproveValues = z.input<typeof freightOverrunApproveFormSchema>;
export type FreightOverrunRejectValues = z.input<typeof freightOverrunRejectFormSchema>;
