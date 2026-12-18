"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES } from "@/constants";
import { PRICING_REQUEST_DETAIL_LABELS as D } from "@/constants/labels-pricing-request";
import { PRICING_ROUTE_LABELS as R } from "@/constants/labels-pricing-request-form";
import { PRICING_REQUEST_LIMITS } from "@/constants/quote-costing";

import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { FormField } from "@/components/shared/FormField";
import { toast } from "@/components/shared/Toast";
import { Textarea } from "@/components/ui/textarea";

import { pricingErrorMessage } from "../../errors";
import { lockRouteFormSchema } from "../../input-schemas";
import { useLockRoute } from "../../mutations";
import { RoutingHeader, initialRouting } from "./RoutingHeader";
import { RoutingLineRow } from "./RoutingLineRow";

import type { RoutingView } from "../../types";

/** "Khoá phương án" (HOP-DONG-API §3.2): một kho + một xưởng mỗi dòng + ghi chú sản xuất; dữ kiện, không tự chọn. */
export function RoutingForm({ id, view }: { id: string; view: RoutingView }) {
  const router = useRouter();
  const lock = useLockRoute();
  const [form, setForm] = useState(() => initialRouting(view));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const correcting = !!view.currentRoute;
  const submit = () => {
    const values = {
      warehouseId: form.warehouseId,
      productionNote: form.productionNote,
      lines: view.lines.map((line) => ({
        lineId: line.lineId,
        producerId: form.producers[line.lineId] ?? "",
      })),
    };
    const parsed = lockRouteFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path.join("."), issue.message]),
        ),
      );
      return;
    }
    setErrors({});
    lock.mutate(
      {
        id,
        body: {
          ...parsed.data,
          version: view.version,
          productionNote: parsed.data.productionNote.trim() || null,
        },
      },
      {
        onSuccess: (request) => {
          toast.success(
            request.status === "COSTED"
              ? D.reusedFrom(request.costed?.reusedFromNumber ?? "")
              : R.lock,
          );
          router.push(ADMIN_ROUTES.pricingRequests.detail(id));
        },
        onError: (error) => toast.error(pricingErrorMessage(error)),
      },
    );
  };
  return (
    <form className="space-y-5 pb-24" onSubmit={(event) => (event.preventDefault(), submit())}>
      <RoutingHeader
        view={view}
        warehouseId={form.warehouseId}
        error={errors.warehouseId}
        onWarehouse={(warehouseId) => setForm((current) => ({ ...current, warehouseId }))}
      />
      <DetailPanel title={D.linesTitle} count={view.lines.length}>
        <table className="w-full">
          <tbody>
            {view.lines.map((line, index) => (
              <RoutingLineRow
                key={line.lineId}
                line={line}
                value={form.producers[line.lineId] ?? ""}
                error={errors[`lines.${index}.producerId`]}
                onChange={(producerId) =>
                  setForm((current) => ({
                    ...current,
                    producers: { ...current.producers, [line.lineId]: producerId },
                  }))
                }
              />
            ))}
          </tbody>
        </table>
      </DetailPanel>
      <FormField id="route-note" label={R.productionNote} error={errors.productionNote}>
        <Textarea
          id="route-note"
          value={form.productionNote}
          maxLength={PRICING_REQUEST_LIMITS.productionNoteMax}
          onChange={(event) =>
            setForm((current) => ({ ...current, productionNote: event.target.value }))
          }
        />
      </FormField>
      <FormBottomBar>
        <button
          type="button"
          className={FORM_BAR_ACTION_CLASS.outline}
          onClick={() => router.back()}
        >
          {R.cancel}
        </button>
        <button type="submit" className={FORM_BAR_ACTION_CLASS.primary} disabled={lock.isPending}>
          {lock.isPending ? R.locking : correcting ? R.correct : R.lock}
        </button>
      </FormBottomBar>
    </form>
  );
}
