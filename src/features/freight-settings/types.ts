import type { z } from "zod";
import type {
  consolidationSettingChangeSchema,
  consolidationSettingFormSchema,
  consolidationSettingInputSchema,
  consolidationSettingSchema,
} from "./schemas";

export type ConsolidationSetting = z.infer<typeof consolidationSettingSchema>;
export type ConsolidationSettingChange = z.infer<typeof consolidationSettingChangeSchema>;
export type ConsolidationSettingBody = z.input<typeof consolidationSettingInputSchema>;
export type ConsolidationSettingFormValues = z.input<typeof consolidationSettingFormSchema>;
