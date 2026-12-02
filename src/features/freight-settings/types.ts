import type { z } from "zod";
import type {
  budgetSettingChangeSchema,
  budgetSettingFormSchema,
  budgetSettingInputSchema,
  budgetSettingSchema,
  consolidationSettingChangeSchema,
  consolidationSettingFormSchema,
  consolidationSettingInputSchema,
  consolidationSettingSchema,
} from "./schemas";

export type BudgetSetting = z.infer<typeof budgetSettingSchema>;
export type BudgetSettingChange = z.infer<typeof budgetSettingChangeSchema>;
export type ConsolidationSetting = z.infer<typeof consolidationSettingSchema>;
export type ConsolidationSettingChange = z.infer<typeof consolidationSettingChangeSchema>;
export type BudgetSettingBody = z.input<typeof budgetSettingInputSchema>;
export type BudgetSettingFormValues = z.input<typeof budgetSettingFormSchema>;
export type BudgetSettingFormOutput = z.output<typeof budgetSettingFormSchema>;
export type ConsolidationSettingBody = z.input<typeof consolidationSettingInputSchema>;
export type ConsolidationSettingFormValues = z.input<typeof consolidationSettingFormSchema>;
