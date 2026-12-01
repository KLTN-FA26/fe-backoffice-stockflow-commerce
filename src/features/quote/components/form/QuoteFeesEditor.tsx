"use client";

import { Controller, useWatch } from "react-hook-form";

import { QUOTE_FEE_LABELS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { shippingFee, wholeOf } from "@/features/quote/shipping-estimate-rules";
import { Card } from "@/components/shared/Card";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { Notice } from "@/components/shared/Notice";

import { MONO } from "../copy";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

const F = QUOTE_FORM_LABELS.fees;

/**
 * Phí của báo giá (14 BR-17, BR-20 sửa 2026-12-01):
 * - Phí khuôn / bản in: BE tự thêm cho SKU sản xuất lần đầu khi lưu nháp; Sale chỉ nhập tiền (0 = miễn phí),
 *   bắt buộc trước khi gửi. Không cho thêm tay (SKU đã từng sản xuất không có phí khuôn).
 * - Phí vận chuyển: một dòng, KHÔNG nhập tay — bằng Σ phụ phí / thùng × số thùng của các dòng (VC-1, VC-2, HOP-DONG-API
 *   shipping-fee §1.6); tổng 0 thì không có dòng. Nháp cũ có phí gõ tay mà chưa có phụ phí: báo lưu lại sẽ thay (O-13).
 */
export function QuoteFeesEditor({
  form,
  quote,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
}) {
  const { control, formState } = form;
  const [plateFees, lines] = useWatch({ control, name: ["plateFees", "lines"] });
  const errors = formState.errors;
  const fee = shippingFee(
    (lines ?? [])
      .filter((line) => (line.sku ?? "").trim() !== "")
      .map((line) => ({
        cartons: wholeOf(line.cartons) ?? 0,
        surcharge: wholeOf(line.shippingSurchargePerCarton),
      })),
  );
  const typed = quote?.shippingFeeDerived
    ? null
    : (quote?.fees.find((item) => item.kind === "SHIPPING_FEE")?.amount ?? null);

  return (
    <Card className="space-y-3">
      <h2 className="text-ink-primary text-sm font-semibold">Phí</h2>
      {(plateFees ?? []).length === 0 && (
        <p className="text-ink-tertiary text-[0.8125rem]">
          Phí khuôn được hệ thống tự thêm sau khi lưu nháp nếu có SKU sản xuất lần đầu.
        </p>
      )}
      {(plateFees ?? []).map((plate, index) => {
        const id = `plate-fee-${index}`;
        const error = errors.plateFees?.[index]?.amount?.message;
        return (
          <FormField
            key={plate.sku}
            id={id}
            label={`${QUOTE_FEE_LABELS.PLATE_FEE} — ${plate.sku}`}
            error={error}
            hint={
              plate.amount === "" ? "Bắt buộc nhập trước khi gửi khách (0 = miễn phí)." : undefined
            }
          >
            <Controller
              control={control}
              name={`plateFees.${index}.amount`}
              render={({ field }) => (
                <MoneyInput
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  echo
                  {...fieldA11y(id, error, plate.amount === "")}
                />
              )}
            />
          </FormField>
        );
      })}
      {/* VC-1: read-only — the server derives the line from the surcharges on every save. */}
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 border-t border-(--table-line) pt-3 text-[0.8125rem]">
        <dt className="text-ink-secondary">
          {QUOTE_FEE_LABELS.SHIPPING_FEE}
          <span className="text-ink-tertiary block text-xs">{F.shippingDerived}</span>
        </dt>
        <dd className="text-ink-primary text-right font-medium">
          {fee.fee > 0 ? (
            <span className={MONO}>{formatMoney(fee.fee, "VND")}</span>
          ) : (
            F.shippingNone
          )}
          {fee.missing > 0 && (
            <span className="text-warning-ink block text-xs font-normal">
              {F.shippingMissing(fee.missing)}
            </span>
          )}
        </dd>
      </dl>
      {typed !== null && <Notice tone="warning">{F.legacyTyped(formatMoney(typed, "VND"))}</Notice>}
    </Card>
  );
}
