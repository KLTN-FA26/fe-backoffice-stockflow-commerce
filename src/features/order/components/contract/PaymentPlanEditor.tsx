"use client";

import { useFieldArray, useWatch } from "react-hook-form";
import { Plus } from "lucide-react";

import { CONTRACT_ESIGN_LIMITS } from "@/constants/contract-esign";
import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { DocumentTable } from "@/components/shared/DocumentTable";
import { Button } from "@/components/ui/button";

import { planDeferredAmount, planTotal } from "../../sales-contract-rules";
import { ContractCreditPosition } from "./ContractCreditPosition";
import { DraftSection } from "./DraftSection";
import { PaymentPlanRow } from "./PaymentPlanRow";
import { PaymentPlanTotals } from "./PaymentPlanTotals";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { DocumentTableColumn } from "@/components/shared/DocumentTable";
import type { ContractFormValues } from "../../sales-contract-form";
import type { DraftSectionState } from "./DraftSection";

const P = ORDER_CONTRACT_LABELS.plan;
const T = CONTRACT_FORM_LABELS.payment;
const TITLE = CONTRACT_DRAFTING_LABELS.sections.payment;

const COLUMNS: readonly DocumentTableColumn[] = [
  { key: "seq", label: "#", width: "w-11" },
  { key: "name", label: P.name },
  { key: "milestone", label: P.milestone, width: "w-36" },
  { key: "days", label: P.days, width: "w-26", align: "right" },
  { key: "batch", label: P.batch, width: "w-36" },
  { key: "basis", label: T.basis, width: "w-46" },
  { key: "amount", label: T.amount, width: "w-42", align: "right" },
  { key: "remove", label: <span className="sr-only">{T.removeColumn}</span>, width: "w-12" },
];

/**
 * Lịch thanh toán: mỗi đợt một hàng — tên, mốc, số ngày (BEFORE_DELIVERY không có), đợt giao gắn kèm (ON_SIGNING không
 * gắn), số tiền hoặc %. F-04.2: dưới cột số tiền là tổng các đợt so với tổng đơn có thuế; % do BE quy ra tiền.
 * bo-20: dưới bảng là công nợ của khách so với phần trả sau giao của lịch này (`ContractCreditPosition`).
 */
export function PaymentPlanEditor({
  state,
  form,
  totalWithTax,
  currency,
  customerId,
  creditWarned = false,
  suggestAction,
}: {
  state: DraftSectionState;
  form: UseFormReturn<ContractFormValues>;
  totalWithTax: number;
  currency: string;
  /** Khách của đơn — đọc công nợ hiện tại; null thì không hiện khối công nợ. */
  customerId: string | null;
  /** The contract already carries a credit warning (`ContractCreditPosition.warned`). */
  creditWarned?: boolean;
  /** "Gợi ý số tiền theo đợt giao", beside the button that adds an installment. */
  suggestAction?: ReactNode;
}) {
  const { control, formState } = form;
  const plan = useFieldArray({ control, name: "paymentPlan" });
  const [entries, batches] = useWatch({ control, name: ["paymentPlan", "deliverySchedule"] });
  const errors = formState.errors.paymentPlan;
  const listError = errors?.root?.message ?? errors?.message;

  return (
    <DraftSection
      section="payment"
      title={TITLE}
      {...state}
      actions={
        <>
          {suggestAction}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={plan.fields.length >= CONTRACT_ESIGN_LIMITS.batches}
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
            <Plus className="size-3.5" aria-hidden="true" /> {T.add}
          </Button>
        </>
      }
    >
      {/* min-w-0: a fieldset is at least as wide as its content, so the table would widen the page instead of scrolling */}
      <fieldset className="min-w-0">
        <legend className="sr-only">{TITLE}</legend>
        {listError && (
          <p role="alert" className="text-danger border-b border-(--table-line) px-4 py-3 text-xs">
            {listError}
          </p>
        )}
        <DocumentTable caption={T.caption} columns={COLUMNS} minWidth="min-w-[63rem]">
          <tbody className="divide-y divide-(--table-line)">
            {plan.fields.map((field, index) => (
              <PaymentPlanRow
                key={field.id}
                form={form}
                index={index}
                batchCount={(batches ?? []).length}
                canRemove={plan.fields.length > 1}
                onRemove={() => plan.remove(index)}
                totalWithTax={totalWithTax}
                currency={currency}
              />
            ))}
          </tbody>
          <PaymentPlanTotals
            sum={planTotal(entries ?? [], totalWithTax)}
            totalWithTax={totalWithTax}
            currency={currency}
            // All but the amounts and the remove buttons
            labelColumns={COLUMNS.length - 2}
            editing
          />
        </DocumentTable>
        <ContractCreditPosition
          customerId={customerId}
          deferred={planDeferredAmount(entries ?? [], totalWithTax)}
          currency={currency}
          warned={creditWarned}
        />
      </fieldset>
    </DraftSection>
  );
}
