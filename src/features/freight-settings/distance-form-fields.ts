import type { PolicyForm } from "./distance-types";
import type { FieldPath } from "react-hook-form";

export function policyFieldPaths(count: number): FieldPath<PolicyForm>[] {
  const fields: FieldPath<PolicyForm>[] = ["minimumFee", "roundingStep", "note"];
  for (let i = 0; i < count; i++)
    for (const key of ["code", "toKm", "dropFee", "pricePerM3", "pricePerExtraKm"] as const)
      fields.push(`bands.${i}.${key}`);
  return fields;
}
