"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { ORDER_PERMISSIONS } from "@/constants";
import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { PLATE_SET_CAUSE_LABELS } from "@/constants/labels-quote-costing";
import { usePermissionChecker } from "@/lib/auth";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { remakeInput } from "../../input-schemas";
import { remakeCausesOf } from "../../lifecycle";
import { remakeErrorMessage } from "../../errors";
import { useRemakePlateSet } from "../../mutations";
import { costDigits, plateSetName } from "../../selectors";
import { BorneFields } from "./BorneFields";
import { ChoiceField, MoneyField, TextAreaField } from "./fields";
import { showServerError } from "./server-errors";

import type { PlateSet, RemakeBody, RemakeValues } from "../../types";

const D = PLATE_SET_LABELS.dialog;

/**
 * Làm lại bộ khuôn: lý do theo trạng thái (`remakeCausesOf`), chi phí gợi ý từ lần làm trước (`remakeCostPrefill`).
 * Công ty chịu chỉ khi làm lại vì hết hạn. Bộ làm một phần đứng trên bộ này sẽ theo bộ mới.
 */
export function RemakeDialog({ set, onClose }: { set: PlateSet; onClose: () => void }) {
  const remake = useRemakePlateSet();
  const can = usePermissionChecker();
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState("");
  const causes = remakeCausesOf(set);
  const form = useForm<RemakeValues, unknown, RemakeBody>({
    resolver: zodResolver(remakeInput),
    mode: "onChange",
    defaultValues: {
      cause: causes.length === 1 ? causes[0] : undefined,
      cost: costDigits(set.remakeCostPrefill),
      companyBorne: false,
      borneKind: can(ORDER_PERMISSIONS.read) ? "ORDER" : "QUOTE",
      borneForId: "",
      note: "",
    },
  });
  const { errors, isValid } = form.formState;
  const cause = useWatch({ control: form.control, name: "cause" });
  const borne = useWatch({ control: form.control, name: "companyBorne" });
  const partials = set.partialSetIds?.length ?? 0;
  const submit = form.handleSubmit((body) => {
    setError(null);
    remake.mutate(
      { id: set.id, version: set.version, body },
      {
        onSuccess: onClose,
        onError: (e) => setError(showServerError(form, e, remakeErrorMessage)),
      },
    );
  });

  return (
    <FormDialog open onOpenChange={(open) => !open && !remake.isPending && onClose()}>
      <FormDialogBody
        title={D.remakeTitle}
        description={
          partials > 0 ? `${plateSetName(set)} · ${D.partialsFollow(partials)}` : plateSetName(set)
        }
        submitLabel={PLATE_SET_LABELS.action.remake}
        canSubmit={isValid}
        isPending={remake.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <Controller
          control={form.control}
          name="cause"
          render={({ field }) => (
            <ChoiceField
              id="plate-remake-cause"
              label={D.remakeCause}
              required
              error={errors.cause?.message}
              value={field.value}
              onChange={field.onChange}
              options={causes.map((value) => ({ value, label: PLATE_SET_CAUSE_LABELS[value] }))}
            />
          )}
        />
        <Controller
          control={form.control}
          name="cost"
          render={({ field }) => (
            <MoneyField
              id="plate-remake-cost"
              label={D.cost}
              required
              error={errors.cost?.message}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
        {cause === "REMAKE_EXPIRED" && (
          <BorneFields
            control={form.control}
            setValue={form.setValue}
            error={errors.borneForId?.message}
            picked={picked}
            onPicked={setPicked}
          />
        )}
        <TextAreaField
          id="plate-remake-note"
          label={borne && cause === "REMAKE_EXPIRED" ? D.reason : D.note}
          required={borne && cause === "REMAKE_EXPIRED"}
          error={errors.note?.message}
          register={form.register("note", { deps: ["companyBorne"] })}
        />
      </FormDialogBody>
    </FormDialog>
  );
}
