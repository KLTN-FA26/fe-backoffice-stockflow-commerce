"use client";

import { useState } from "react";

import { ROUTE_CHANGE_LABELS as C } from "@/constants/labels-pricing-request-form";
import { PRICING_REQUEST_LIMITS } from "@/constants/quote-costing";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FormField } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import { pricingErrorMessage } from "../../errors";
import { costRouteChangeSchema } from "../../input-schemas";
import { useCostRouteChange } from "../../route-change-mutations";

import type { RouteChange } from "../../types";

/** Kế toán tính lại giá vốn từng dòng đổi xưởng (HOP-DONG-API §5); tăng → chờ QLKD duyệt, không tăng → áp dụng ngay. */
export function CostRouteChangeDialog({
  change,
  onClose,
}: {
  change: RouteChange;
  onClose: () => void;
}) {
  const cost = useCostRouteChange();
  const [costs, setCosts] = useState<Record<string, string>>({});
  const [validUntil, setValidUntil] = useState("");
  const [note, setNote] = useState("");
  const [invalid, setInvalid] = useState(false);
  const save = () => {
    const parsed = costRouteChangeSchema.safeParse({
      validUntil: validUntil || null,
      note,
      lines: change.lines.map((line) => ({
        lineId: line.lineId,
        unitCost: Number(costs[line.lineId] ?? ""),
      })),
    });
    setInvalid(!parsed.success);
    if (!parsed.success) return;
    cost.mutate(
      {
        id: change.id,
        body: { ...parsed.data, version: change.version, note: parsed.data.note.trim() || null },
      },
      { onSuccess: onClose },
    );
  };
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !cost.isPending && onClose()}
      title={C.dialogs.costTitle}
      description={change.requestNumber}
      variant="default"
      confirmLabel={C.dialogs.save}
      closeOnConfirm={false}
      loading={cost.isPending}
      error={invalid ? C.dialogs.unitCost : cost.isError ? pricingErrorMessage(cost.error) : null}
      onConfirm={save}
    >
      <div className="space-y-3">
        {change.lines.map((line) => (
          <FormField
            key={line.lineId}
            id={`cost-${line.lineId}`}
            label={`${line.sku} · ${C.dialogs.unitCost}`}
            required
          >
            <Input
              id={`cost-${line.lineId}`}
              inputMode="numeric"
              value={costs[line.lineId] ?? ""}
              onChange={(event) =>
                setCosts((current) => ({
                  ...current,
                  [line.lineId]: event.target.value.replace(/\D/g, ""),
                }))
              }
            />
          </FormField>
        ))}
        <FormField id="cost-valid" label={C.dialogs.validUntil}>
          <Input
            id="cost-valid"
            type="date"
            value={validUntil}
            onChange={(event) => setValidUntil(event.target.value)}
          />
        </FormField>
        <FormField id="cost-note" label={C.dialogs.note}>
          <Input
            id="cost-note"
            value={note}
            maxLength={PRICING_REQUEST_LIMITS.costNoteMax}
            onChange={(event) => setNote(event.target.value)}
          />
        </FormField>
      </div>
    </ConfirmDialog>
  );
}
