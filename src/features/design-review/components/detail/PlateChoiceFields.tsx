"use client";

import { useId } from "react";

import { formatVND } from "@/lib/format/money";

import { designReviewErrorMessage } from "@/features/design-review/errors";
import {
  DESIGN_PLATE_CHOICE_LABELS as K,
  DESIGN_PLATE_LABELS as L,
  DESIGN_PLATE_REFUSAL_LABELS,
  DESIGN_PLATE_SET_STATUS_LABELS,
} from "@/features/design-review/plate-labels";
import { plateChoiceIssues, plateChoiceOptions } from "@/features/design-review/schemas-plate";

import { FormField, fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { TextField } from "@/components/shared/TextField";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import type { DesignPlateChoiceKind } from "@/features/design-review/plate-labels";
import type { DesignPlateFields, DesignPlateOptions } from "@/features/design-review/schemas-plate";

/** What the fields need of the plate options query. */
export interface PlateOptionsState {
  data: DesignPlateOptions | undefined;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/** "Mã cũ X · Đang dùng · Nhà in Y · 1.200.000 ₫": the parent SKU's set the choices build on. */
function parentLine(options: DesignPlateOptions): string | null {
  const parent = options.parent;
  if (!parent) return null;
  const set = parent.plateSet;
  if (!set) return `${L.parent(parent.sku)} · ${L.parentNoSet}`;
  return [
    L.parent(parent.sku),
    DESIGN_PLATE_SET_STATUS_LABELS[set.status] ?? set.status,
    set.expired ? L.expired : null,
    set.holderName,
    set.cost != null ? formatVND(set.cost) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The plate choice of one design in an approval (KE-HOACH 3.11.4): the kinds the BE offers now (a kind refused for a
 * reason about the parent's set is shown disabled with that reason; one that does not apply is hidden), the cost when
 * the kind makes plates, and for PARTIAL how many are made again. Controlled; the rules are in `schemas-plate.ts`.
 */
export function PlateChoiceFields({
  query,
  fields,
  onChange,
  disabled,
  designName,
}: {
  query: PlateOptionsState;
  fields: DesignPlateFields;
  onChange: (fields: DesignPlateFields) => void;
  disabled?: boolean;
  /** In a round: the design the choice is for, read by screen readers with the group's name. */
  designName?: string;
}) {
  const label = L.title;
  const id = useId();
  const labelId = `${id}-label`;
  const costId = `${id}-cost`;
  const options = query.data;

  if (query.isError)
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-ink-secondary text-xs font-medium">{label}</span>
        <div className="flex items-center gap-2">
          <p role="alert" className="text-danger text-xs">
            {L.loadFailed} {designReviewErrorMessage(query.error)}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() => void query.refetch()}
          >
            {L.retry}
          </Button>
        </div>
      </div>
    );
  if (!options)
    return (
      <p role="status" className="text-ink-secondary text-[0.8125rem]">
        {L.loading}
      </p>
    );

  const shown = plateChoiceOptions(options);
  const refused = shown.filter((option) => !option.allowed);
  const issues = plateChoiceIssues(options, fields);
  const parent = parentLine(options);
  const costed =
    fields.kind != null && options.allowed.includes(fields.kind) && fields.kind !== "REUSE_PARENT";
  // An empty cost is conveyed by the disabled approve button; a wrong one is said under the field.
  const costError = fields.cost.trim() ? issues.cost : undefined;
  const set = (patch: Partial<DesignPlateFields>) => onChange({ ...fields, ...patch });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label id={labelId} className="text-ink-secondary text-xs font-medium">
          {label}
        </Label>
        <SegmentedControl<DesignPlateChoiceKind>
          labelledBy={designName ? undefined : labelId}
          label={designName ? `${label} — ${designName}` : undefined}
          value={fields.kind ?? undefined}
          onChange={(kind) => set({ kind })}
          disabled={disabled}
          options={shown.map((option) => ({
            value: option.kind,
            label: K[option.kind],
            disabled: !option.allowed,
          }))}
        />
        {refused.map((option) => (
          <p key={option.kind} className="text-ink-tertiary text-xs">
            {K[option.kind]}: {DESIGN_PLATE_REFUSAL_LABELS[option.reason ?? ""] ?? option.reason}
          </p>
        ))}
        {parent && <p className="text-ink-tertiary text-xs">{parent}</p>}
      </div>
      {costed && (
        <div className="grid grid-cols-2 gap-3">
          <FormField id={costId} label={L.cost} required error={costError}>
            <MoneyInput
              {...fieldA11y(costId, costError)}
              value={fields.cost}
              onChange={(cost) => set({ cost })}
              disabled={disabled}
            />
          </FormField>
          {fields.kind === "PARTIAL" && (
            <TextField
              label={L.partialCount}
              inputMode="numeric"
              className={`${FORM_INPUT_CLASS} tabular-nums`}
              value={fields.plateCount}
              disabled={disabled}
              hint={L.partialCountHint}
              error={issues.plateCount}
              onChange={(event) => set({ plateCount: event.target.value })}
            />
          )}
        </div>
      )}
    </div>
  );
}
