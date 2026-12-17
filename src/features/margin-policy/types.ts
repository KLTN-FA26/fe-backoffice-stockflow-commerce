import type {
  changeFilter,
  changeFilterParams,
  defaultForm,
  defaultUpdateInput,
  impactInput,
  typePairForm,
  typePairInput,
} from "./form-schemas";
import type {
  impactTierDto,
  marginChangeDto,
  marginDefaultsDto,
  marginImpactDto,
  marginPolicyDto,
  productTypeDto,
} from "./schemas";
import type { z } from "zod";

export type MarginDefaults = z.infer<typeof marginDefaultsDto>;
export type MarginPolicy = z.infer<typeof marginPolicyDto>;
export type ProductTypePolicy = z.infer<typeof productTypeDto>;
export type MarginChange = z.infer<typeof marginChangeDto>;
export type MarginImpact = z.infer<typeof marginImpactDto>;
export type ImpactTier = z.infer<typeof impactTierDto>;
export type DefaultForm = z.input<typeof defaultForm>;
export type DefaultFormOutput = z.output<typeof defaultForm>;
export type TypePairForm = z.input<typeof typePairForm>;
export type TypePairFormOutput = z.output<typeof typePairForm>;
export type DefaultUpdateInput = z.infer<typeof defaultUpdateInput>;
export type TypePairInput = z.infer<typeof typePairInput>;
export type ImpactInput = z.infer<typeof impactInput>;
export type ChangeFilter = z.infer<typeof changeFilter>;
export type ChangeFilterParams = z.infer<typeof changeFilterParams>;
