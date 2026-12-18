/**
 * Where a BE refusal of a quote save lands on the form (pure): a field error's body path → the form path.
 */

/** `lines[2].cartonPrice` (BE) → `lines.2.cartonPrice` (react-hook-form). */
export function toFormPath(field: string): string {
  return field.replace(/\[(\d+)\]/g, ".$1");
}

/** A BE field of the body → the form's: `fees[i]` are the plate fees in order (form-body.ts: PLATE_FEE only). */
export function bodyFieldPath(field: string): string | null {
  const fee = /^fees\[(\d+)\]/.exec(field);
  return fee ? `plateFees.${fee[1]}.amount` : null;
}
