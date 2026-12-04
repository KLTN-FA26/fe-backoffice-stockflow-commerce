"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { UI_LABELS, WAREHOUSE_CAPACITY_LIMITS } from "@/constants";
import { isStaleApiError } from "@/lib/api/error-message";

import { capacityErrorMessage } from "@/features/warehouse-capacity/errors";
import { useUpdateUtilizationFactor } from "@/features/warehouse-capacity/mutations";
import { factorFromPercent, utilizationFactorInput } from "@/features/warehouse-capacity/schemas";
import { factorPercentText } from "@/features/warehouse-capacity/selectors";

import { FormDialogBody } from "@/components/shared/FormDialog";
import { FORM_INPUT_CLASS, FormField, fieldA11y } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import type { FactorWarehouse, UtilizationFactorInput } from "@/features/warehouse-capacity/types";

const D = UI_LABELS.warehouseCapacity.factorDialog;
const FIELD_ID = "capacity-factor";
const CLEARANCE_ID = "capacity-clearance";
const NUMBER_INPUT_CLASS = `${FORM_INPUT_CLASS} font-[family-name:var(--font-mono)] tabular-nums`;

/** Form hệ số sử dụng + khe hở của một bản kho đã đọc (docs 06 §4.6 bước 2, C43 chốt lại 2026-12-04). */
export function FactorForm({
  warehouse,
  onReload,
  onClose,
}: {
  warehouse: FactorWarehouse;
  onReload: () => void;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<UtilizationFactorInput>({
    resolver: zodResolver(utilizationFactorInput),
    mode: "onChange",
    // Kho cũ chưa có thiết lập → mặc định 100% và 10 mm (docs 06 §4.6 bước 2, C43)
    defaultValues: {
      factorPercent: factorPercentText(warehouse.utilizationFactor ?? 1),
      binClearanceMm: String(
        warehouse.binClearanceMm ?? WAREHOUSE_CAPACITY_LIMITS.clearanceMmDefault,
      ),
    },
  });
  const message = form.formState.errors.factorPercent?.message;
  const clearanceMessage = form.formState.errors.binClearanceMm?.message;
  const update = useUpdateUtilizationFactor();

  const submit = form.handleSubmit(({ factorPercent, binClearanceMm }) => {
    setError(null);
    update.mutate(
      {
        warehouse,
        utilizationFactor: factorFromPercent(factorPercent),
        binClearanceMm: Number(binClearanceMm),
      },
      {
        onSuccess: onClose,
        onError: (failure) => {
          // Kho vừa bị sửa ở nơi khác → tải lại bản kho (version mới), giữ số đã nhập
          if (isStaleApiError(failure)) onReload();
          setError(capacityErrorMessage(failure));
        },
      },
    );
  });

  return (
    <FormDialogBody
      title={D.title}
      description={D.description}
      submitLabel={D.submit}
      canSubmit={form.formState.isValid}
      isPending={update.isPending}
      error={error}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      <FormField id={FIELD_ID} label={D.field} required error={message} hint={D.hint}>
        <Input
          {...form.register("factorPercent")}
          {...fieldA11y(FIELD_ID, message, true)}
          inputMode="decimal"
          autoFocus
          className={NUMBER_INPUT_CLASS}
        />
      </FormField>
      <FormField
        id={CLEARANCE_ID}
        label={D.clearanceField}
        required
        error={clearanceMessage}
        hint={D.clearanceHint}
      >
        <Input
          {...form.register("binClearanceMm")}
          {...fieldA11y(CLEARANCE_ID, clearanceMessage, true)}
          inputMode="numeric"
          className={NUMBER_INPUT_CLASS}
        />
      </FormField>
    </FormDialogBody>
  );
}
