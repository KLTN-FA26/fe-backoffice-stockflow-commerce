import type { z } from "zod";

import type {
  printCellDtoSchema,
  printImpactDtoSchema,
  printProductTypeDtoSchema,
  printMethodDtoSchema,
  printMethodFormSchema,
  printUsageSchema,
} from "./schemas";
import type {
  typeMemberSchema,
  unmatchedTemplateSchema,
  variantTypeSchema,
} from "./schemas-product-type";
import type { effectiveRulesSchema, printOptionSchema, variantRuleSchema } from "./schemas-rules";

export type PrintMethod = z.infer<typeof printMethodDtoSchema>;
export type PrintCell = z.infer<typeof printCellDtoSchema>;
export type PrintUsage = z.infer<typeof printUsageSchema>;
export type PrintMethodForm = z.input<typeof printMethodFormSchema>;
export type PrintMethodFormOutput = z.output<typeof printMethodFormSchema>;
export type PrintProductType = z.infer<typeof printProductTypeDtoSchema>;
export type PrintImpact = z.infer<typeof printImpactDtoSchema>;
export type UnmatchedTemplate = z.infer<typeof unmatchedTemplateSchema>;
export type TypeMember = z.infer<typeof typeMemberSchema>;
export type VariantType = z.infer<typeof variantTypeSchema>;
export type EffectiveRules = z.infer<typeof effectiveRulesSchema>;
export type EffectiveTemplate = EffectiveRules["templates"][number];
export type PrintOptionRow = z.infer<typeof printOptionSchema>;
export type VariantRule = z.infer<typeof variantRuleSchema>;
