"use client";

import { useFormContext, useWatch } from "react-hook-form";
import { Plus, X } from "lucide-react";

import {
  CARTON_OUTCOME_LABELS,
  DELIVERY_RECORD_DIALOG_LABELS as D,
  TRANSPORT_INCIDENT_LABELS,
} from "@/constants";
import { needsIncident } from "@/features/shipping/delivery-record-selectors";
import { Button } from "@/components/ui/button";

import { IncidentFields } from "../incident/IncidentFields";
import { FieldError } from "../primitives";
import { UploadIdsField } from "./UploadIdsField";

import type { DeliveryFormFields, DeliveryFormState } from "./delivery-form-state";

/**
 * Sự cố vận chuyển trong lệnh nhập thay (BR-53): bắt buộc phủ mọi thùng thiếu / từ chối do hư (trừ thùng đã có sự cố chưa huỷ).
 * "Thêm sự cố" điền sẵn các thùng còn thiếu sự cố; mỗi sự cố có loại, nguyên nhân, thùng, ảnh tuỳ chọn.
 */
export function IncidentDraftList({
  state,
  shipmentId,
}: {
  state: DeliveryFormState;
  shipmentId: string;
}) {
  const form = useFormContext<DeliveryFormFields>();
  const { cartonValues } = state;
  const drafts = useWatch({ control: form.control, name: "incidents" });
  const options = state.cartons
    .filter((carton) => {
      const value = cartonValues.find((c) => c.packageId === carton.packageId);
      return value ? needsIncident(value) : false;
    })
    .map((carton) => {
      const outcome = cartonValues.find((c) => c.packageId === carton.packageId)?.outcome;
      return { ...carton, hint: outcome ? CARTON_OUTCOME_LABELS[outcome] : undefined };
    });
  if (options.length === 0 && state.incidentFields.length === 0) return null;
  const errors = form.formState.errors.incidents;
  const codes = state.uncovered.map((id) => state.labelOf(id) ?? id).join(", ");
  return (
    <section aria-labelledby="record-incidents-title" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="record-incidents-title" className="text-ink-primary text-[0.8125rem] font-semibold">
          {D.incidents}
        </h3>
        <Button type="button" size="sm" variant="outline" onClick={state.addIncident}>
          <Plus className="size-3.5" aria-hidden /> {D.addIncident}
        </Button>
      </div>
      {codes && <p className="text-ink-secondary text-xs">{D.incidentsHint(codes)}</p>}
      {state.incidentFields.map((field, index) => {
        const draft = drafts[index];
        const selected = draft?.packageIds ?? [];
        const rowErrors = errors?.[index];
        return (
          <div
            key={field.id}
            className="border-border-default space-y-3 rounded-[var(--r-sm)] border p-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-ink-primary text-xs font-semibold">{D.incident(index + 1)}</p>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={D.removeIncident(index + 1)}
                onClick={() => state.removeIncident(index)}
              >
                <X className="size-4" aria-hidden />
              </Button>
            </div>
            <IncidentFields
              id={`record-incident-${field.id}`}
              type={draft?.type}
              onType={(type) =>
                form.setValue(`incidents.${index}.type`, type, { shouldValidate: true })
              }
              typeError={rowErrors?.type?.message}
              cause={form.register(`incidents.${index}.cause`)}
              causeError={rowErrors?.cause?.message}
              options={options}
              selected={selected}
              onToggle={(packageId, checked) =>
                form.setValue(
                  `incidents.${index}.packageIds`,
                  checked ? [...selected, packageId] : selected.filter((id) => id !== packageId),
                  { shouldValidate: true },
                )
              }
              cartonsError={rowErrors?.packageIds?.message}
            />
            <UploadIdsField
              shipmentId={shipmentId}
              kind="INCIDENT"
              label={TRANSPORT_INCIDENT_LABELS.photos}
              required={false}
              onChange={state.onUploads(
                `incident-${field.id}`,
                `incidents.${index}.photoUploadIds`,
              )}
            />
          </div>
        );
      })}
      <FieldError>{errors?.message ?? errors?.root?.message}</FieldError>
    </section>
  );
}
