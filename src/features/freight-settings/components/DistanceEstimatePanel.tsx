"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import { PRICING_LABELS as L, PRICING_ERRORS } from "@/constants/labels-pricing-settings";
import { WAREHOUSE_PERMISSIONS } from "@/constants/permissions";
import { PRICING_LIMITS } from "@/constants/pricing-settings";

import { serverErrorMessage } from "@/lib/api/error-message";
import { useCan } from "@/lib/auth";
import { useWarehouseOptions, warehouseOptionLabel } from "@/lib/references/warehouse-options";

import { SettingsPointField } from "@/components/backoffice/SettingsPointField";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { Button } from "@/components/ui/button";

import { useDistanceEstimate } from "../distance-mutations";
import { useDistancePolicy } from "../distance-queries";
import { estimateForm } from "../estimate-form-schema";
import { choosableBands } from "../selectors";
import { EstimateBatchFields } from "./EstimateBatchFields";
import { EstimateChoiceField } from "./EstimateChoiceField";
import { EstimateResult } from "./EstimateResult";

import type { EstimateInput } from "../distance-types";
import type { EstimateForm } from "../estimate-form-schema";

export function DistanceEstimatePanel() {
  const form = useForm<EstimateForm, unknown, EstimateInput>({
    resolver: zodResolver(estimateForm),
    mode: "onChange",
    defaultValues: {
      warehouseId: "",
      bandCode: "",
      address: "",
      latitude: null,
      longitude: null,
      batches: [{ volumeM3: "", cartonLines: [] }],
    },
  });
  const value = useWatch({ control: form.control });
  const signature = JSON.stringify(value);
  const [submittedSignature, setSubmittedSignature] = useState<string | null>(null);
  const fields = useFieldArray({ control: form.control, name: "batches" });
  const policy = useDistancePolicy(true);
  // Gộp địa chỉ kho 05/12: chọn trong danh mục kho đang hoạt động (`GET /warehouses?status=ACTIVE`, cần
  // `warehouse-warehouses:READ`); km tính từ địa chỉ của kho đó.
  const warehouses = useWarehouseOptions(useCan(WAREHOUSE_PERMISSIONS.read));
  const mutation = useDistanceEstimate();
  const submit = form.handleSubmit((body) => {
    setSubmittedSignature(signature);
    mutation.mutate(body);
  });
  return (
    <DetailPanel title={L.estimate}>
      <form
        className="space-y-(--space-lg)"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <EstimateChoiceField
          control={form.control}
          name="warehouseId"
          label={L.warehouse}
          options={(warehouses.data ?? []).map((w) => ({
            value: w.warehouseId,
            label: warehouseOptionLabel(w),
          }))}
          placeholder={L.warehouse}
        />
        <EstimateChoiceField
          control={form.control}
          name="bandCode"
          label={L.band}
          // Only the bands BE takes by hand: the open band needs the km (400 OpenBandByHand).
          options={choosableBands(policy.data?.bands ?? []).map((b) => ({
            value: b.code,
            label: b.code,
          }))}
          placeholder={L.automatic}
        />
        <SettingsPointField
          id="estimate-address"
          label={L.destination}
          value={value.address ?? ""}
          located={value.latitude != null}
          onChange={(address) => form.setValue("address", address, { shouldDirty: true })}
          onPoint={(p) => {
            form.setValue("latitude", p?.latitude ?? null, { shouldValidate: true });
            form.setValue("longitude", p?.longitude ?? null, { shouldValidate: true });
          }}
        />
        {fields.fields.map((b, i) => (
          <div key={b.id}>
            <EstimateBatchFields form={form} index={i} />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={fields.fields.length === 1}
              onClick={() => fields.remove(i)}
            >
              {L.removeBatch}
            </Button>
          </div>
        ))}
        <div className="flex gap-(--space-sm)">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={fields.fields.length >= PRICING_LIMITS.batches}
            onClick={() => fields.append({ volumeM3: "", cartonLines: [] })}
          >
            {L.addBatch}
          </Button>
          <Button type="submit" size="sm" disabled={!form.formState.isValid || mutation.isPending}>
            {L.estimate}
          </Button>
        </div>
        {mutation.isError && (
          <p role="alert" className="text-danger text-sm">
            {serverErrorMessage(mutation.error, PRICING_ERRORS)}
          </p>
        )}
      </form>
      {mutation.data &&
        !mutation.isPending &&
        signature === submittedSignature &&
        (mutation.data.policyVersionNo === null ||
          mutation.data.policyVersionNo === policy.data?.versionNo) && (
          <EstimateResult estimate={mutation.data} />
        )}
    </DetailPanel>
  );
}
