"use client";

import { useFieldArray, useWatch } from "react-hook-form";
import { Plus } from "lucide-react";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { formatMoney } from "@/lib/format/money";
import { Button } from "@/components/ui/button";

import { planDeferredAmount, planTotal } from "../../sales-contract-rules";

import { ContractCreditPosition } from "./ContractCreditPosition";
import { PaymentPlanRow } from "./PaymentPlanRow";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";

const P = ORDER_CONTRACT_LABELS.plan;

/**
 * Lịch thanh toán: mỗi đợt một hàng — tên, mốc, số tiền hoặc %, số ngày (BEFORE_DELIVERY không có), đợt giao gắn kèm
 * (ON_SIGNING không gắn). F-04.2: hiện "Tổng các đợt / Tổng đơn có thuế" và chênh lệch trước khi lưu; % do BE quy ra tiền.
 * bo-20: dưới tổng là công nợ của khách so với phần trả sau giao của lịch này (`ContractCreditPosition`).
 */
export function PaymentPlanEditor({
  form,
  totalWithTax,
  currency,
  customerId,
  creditWarned = false,
}: {
  form: UseFormReturn<ContractFormValues>;
  totalWithTax: number;
  currency: string;
  /** Khách của đơn — đọc công nợ hiện tại; null thì không hiện khối công nợ. */
  customerId: string | null;
  /** The contract already carries a credit warning (`ContractCreditPosition.warned`). */
  creditWarned?: boolean;
}) {
  const { control, formState } = form;
  const plan = useFieldArray({ control, name: "paymentPlan" });
  const [entries, batches] = useWatch({ control, name: ["paymentPlan", "deliverySchedule"] });
  const sum = planTotal(entries ?? [], totalWithTax);
  const diff = sum - totalWithTax;
  const errors = formState.errors.paymentPlan;
  const listError = errors?.root?.message ?? errors?.message;

  return (
    // min-w-0: fieldset mặc định rộng tối thiểu bằng nội dung — thẻ đợt sẽ tràn khỏi khung thay vì co lại (bo-20)
    <fieldset className="min-w-0 space-y-3">
      <legend className="sr-only">Lịch thanh toán</legend>
      {listError && (
        <p role="alert" className="text-danger text-xs">
          {listError}
        </p>
      )}
      {/* Mỗi đợt một lưới: điều khiển cùng baseline, gợi ý ngay dưới trường tương ứng. */}
      <ul className="space-y-3">
        {plan.fields.map((field, i) => (
          <PaymentPlanRow
            key={field.id}
            form={form}
            index={i}
            batchCount={(batches ?? []).length}
            canRemove={plan.fields.length > 1}
            onRemove={() => plan.remove(i)}
            totalWithTax={totalWithTax}
            currency={currency}
          />
        ))}
      </ul>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-t border-(--table-line) pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={plan.fields.length >= 20}
          onClick={() =>
            plan.append({
              name: "",
              milestone: "AFTER_DELIVERY",
              mode: "amount",
              value: "",
              dueDays: "",
              deliveryBatchSeq: "",
            })
          }
        >
          <Plus className="size-3.5" /> Thêm đợt thanh toán
        </Button>
        <div aria-live="polite" className="ml-auto text-[0.8125rem]">
          <dl className="grid grid-cols-[auto_auto] gap-x-8 gap-y-1">
            <dt className="text-ink-secondary">{P.total}</dt>
            <dd className="text-right font-semibold tabular-nums">{formatMoney(sum, currency)}</dd>
            <dt className="text-ink-secondary">{P.orderTotal}</dt>
            <dd className="text-right font-semibold tabular-nums">
              {formatMoney(totalWithTax, currency)}
            </dd>
          </dl>
          {diff !== 0 && (
            <p className="text-danger mt-1 text-right tabular-nums">
              {P.difference(formatMoney(Math.abs(diff), currency), diff > 0)}
            </p>
          )}
        </div>
      </div>
      <ContractCreditPosition
        customerId={customerId}
        deferred={planDeferredAmount(entries ?? [], totalWithTax)}
        currency={currency}
        warned={creditWarned}
      />
    </fieldset>
  );
}
