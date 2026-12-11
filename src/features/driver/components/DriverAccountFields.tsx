"use client";

import { useWatch } from "react-hook-form";

import { UI_LABELS } from "@/constants";
import { warehouseOptionLabel } from "@/lib/references/warehouse-options";

import { useDriverCandidates } from "@/features/driver/queries";
import { candidateOption } from "@/features/driver/selectors";

import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";

import { AssignWarehouseNotice } from "./AssignWarehouseNotice";

import type { UseFormReturn } from "react-hook-form";
import type { DriverCreateInput, DriverCreateValues } from "@/features/driver/types";
import type { WarehouseOption } from "@/lib/references/warehouse-options";

const L = UI_LABELS.driver;
const F = L.field;
const DIRTY = { shouldDirty: true, shouldValidate: true } as const;

export type DriverForm = UseFormReturn<DriverCreateInput, unknown, DriverCreateValues>;

export interface DriverWarehouseOptions {
  warehouses: readonly WarehouseOption[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}

const comboText = (label: string, placeholder: string, search: string) => ({
  ariaLabel: label,
  placeholder,
  search,
  loading: L.filter.loading,
  empty: L.filter.empty,
  failed: L.loadFailedTitle,
  retry: UI_LABELS.common.retry,
});

/**
 * Bước chọn kho → tài khoản khi gắn hồ sơ (BE `GET /drivers/candidates?warehouseId=`): chỉ tài khoản Tài xế được gán kho
 * đó và chưa có hồ sơ. Kho không có ai → giải thích System Admin phải tạo / gán trước; link sang màn Người dùng chỉ hiện
 * khi người xem có quyền đọc người dùng (UI-only, theo mã quyền).
 */
export function DriverAccountFields({
  form,
  o,
  canSeeUsers,
}: {
  form: DriverForm;
  o: DriverWarehouseOptions;
  canSeeUsers: boolean;
}) {
  const errors = form.formState.errors;
  const [warehouseId, userId] = useWatch({
    control: form.control,
    name: ["warehouseId", "userId"],
  });
  const candidates = useDriverCandidates(warehouseId || undefined);
  const warehouse = o.warehouses.find((w) => w.warehouseId === warehouseId);
  const options = (candidates.data ?? []).map(candidateOption);
  const user = options.find((c) => c.value === userId);
  const noCandidates = Boolean(warehouseId) && candidates.data?.length === 0;
  return (
    <>
      <FormField
        id="driver-warehouse"
        label={F.warehouseId}
        required
        error={errors.warehouseId?.message}
      >
        <OptionCombobox
          id="driver-warehouse"
          openOnClick
          text={comboText(F.warehouseId, L.form.warehousePlaceholder, L.filter.warehouseSearch)}
          displayValue={warehouse ? warehouseOptionLabel(warehouse) : ""}
          options={o.warehouses.map((w) => ({
            value: w.warehouseId,
            label: warehouseOptionLabel(w),
          }))}
          loading={o.loading}
          failed={o.failed}
          onRetry={o.onRetry}
          onSelect={(value) => {
            form.setValue("warehouseId", value, DIRTY);
            form.setValue("userId", "", DIRTY);
          }}
          hasError={Boolean(errors.warehouseId)}
        />
      </FormField>
      <FormField
        id="driver-user"
        label={F.userId}
        required
        hint={warehouseId ? L.form.userHint : L.form.userPickWarehouseFirst}
        error={errors.userId?.message}
      >
        <OptionCombobox
          id="driver-user"
          openOnClick
          disabled={!warehouseId || noCandidates}
          text={{
            ...comboText(F.userId, L.form.userPlaceholder, L.filter.userSearch),
            failed: L.form.candidatesFailed,
          }}
          displayValue={user?.label ?? ""}
          options={options}
          loading={candidates.isPending && Boolean(warehouseId)}
          failed={candidates.isError}
          onRetry={() => void candidates.refetch()}
          onSelect={(value) => form.setValue("userId", value, DIRTY)}
          hasError={Boolean(errors.userId)}
        />
      </FormField>
      {noCandidates && (
        <AssignWarehouseNotice
          title={L.form.noCandidatesTitle}
          text={L.form.noCandidates}
          canSeeUsers={canSeeUsers}
        />
      )}
    </>
  );
}
