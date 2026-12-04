import type {
  estimateDto,
  estimateInput,
  originChangeDto,
  originDto,
  originInput,
  policyDto,
  policyForm,
  policyInput,
} from "./distance-schemas";
import type { z } from "zod";

export type DistancePolicy = z.infer<typeof policyDto>;
export type PolicyInput = z.infer<typeof policyInput>;
export type PolicyForm = z.input<typeof policyForm>;
export type Origin = z.infer<typeof originDto>;
export type OriginInput = z.infer<typeof originInput>;
export type OriginChange = z.infer<typeof originChangeDto>;
export type Estimate = z.infer<typeof estimateDto>;
export type EstimateInput = z.infer<typeof estimateInput>;
