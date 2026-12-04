import type {
  plateCreateInput,
  plateFeeDto,
  plateForm,
  plateUpdateInput,
  thresholdDto,
  thresholdForm,
  thresholdInput,
} from "./schemas";
import type { z } from "zod";

export type Threshold = z.infer<typeof thresholdDto>;
export type ThresholdInput = z.infer<typeof thresholdInput>;
export type ThresholdForm = z.input<typeof thresholdForm>;
export type ThresholdOutput = z.output<typeof thresholdForm>;
export type PlateFee = z.infer<typeof plateFeeDto>;
export type PlateCreate = z.infer<typeof plateCreateInput>;
export type PlateUpdate = z.infer<typeof plateUpdateInput>;
export type PlateForm = z.input<typeof plateForm>;
export type PlateOutput = z.output<typeof plateForm>;
