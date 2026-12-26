"use client";

import { useWatch } from "react-hook-form";

import {
  CONTRACT_ESIGN_LABELS as L,
  CONTRACT_ESIGN_LIMITS as LIMITS,
} from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { FormField, FORM_INPUT_CLASS, fieldA11y } from "@/components/shared/FormField";
import { StatusDot as StatusBadge } from "@/components/shared/StatusDot";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { shortfallTermsNonstandard } from "../../sales-contract-shortfall-terms";
import { titleLooksLikeName } from "../../sales-contract-signers";

import { ContractShortfallTermsFields } from "./ContractShortfallTermsFields";

import type { SalesContract } from "../../sales-contract-schemas";
import type { UseFormReturn } from "react-hook-form";
import type { ContractFormOutput, ContractFormValues } from "../../sales-contract-form";

const SIGNERS = ORDER_CONTRACT_LABELS.signers;
const NUMERIC_FIELDS = ["penaltyPercent", "quantityTolerancePercent", "warrantyMonths"] as const;
const SIGNER_FIELDS = [
  "sellerSignerName",
  "sellerSignerTitle",
  "authorizationRef",
  "buyerSignerName",
  "buyerSignerTitle",
] as const;
type SignerField = (typeof SIGNER_FIELDS)[number];

/**
 * Cảnh báo mềm của người ký khi đang gõ (F7 / L14, không chặn lưu — BE kiểm lại và trả `signerWarnings`): chức vụ trông như
 * tên người; người ký bên bán khác người đại diện mà chưa có số giấy uỷ quyền.
 */
function signerWarnings(
  values: readonly (string | null | undefined)[],
  parties: Pick<SalesContract, "seller" | "buyer"> | undefined,
): Partial<Record<SignerField, string>> {
  const [sellerName, sellerTitle, authorization, buyerName, buyerTitle] = values.map(
    (value) => value?.trim() ?? "",
  );
  const names = [
    sellerName,
    buyerName,
    parties?.seller.representative,
    parties?.buyer.representative,
  ];
  const representative = parties?.seller.representative?.trim();
  return {
    ...(sellerTitle && titleLooksLikeName(sellerTitle, names)
      ? { sellerSignerTitle: SIGNERS.titleLooksLikeName }
      : {}),
    ...(buyerTitle && titleLooksLikeName(buyerTitle, names)
      ? { buyerSignerTitle: SIGNERS.titleLooksLikeName }
      : {}),
    ...(sellerName && representative && sellerName !== representative && !authorization
      ? { authorizationRef: SIGNERS.sellerWithoutAuthorization }
      : {}),
  };
}

type TermsForm = UseFormReturn<ContractFormValues, unknown, ContractFormOutput>;

/** Điều khoản riêng và ba điều khoản số (phạt, dung sai, bảo hành) — phần "Điều khoản" của form soạn (kế hoạch 2). */
export function ContractTermsFields({
  form,
  standardTerms,
}: {
  standardTerms?: SalesContract["standardTerms"];
  form: TermsForm;
}) {
  const terms = useWatch({ control: form.control, name: "specialTerms" }) ?? "";
  const numeric = useWatch({ control: form.control, name: NUMERIC_FIELDS });
  const [choiceDays, feeClause] = useWatch({
    control: form.control,
    name: ["shortfallChoiceDays", "failedDeliveryFeeClause"],
  });
  // BR-28 (14): dung sai, hạn chọn hướng giao thiếu, điều khoản giao thất bại khác chuẩn → cần duyệt (hợp đồng API P7 §D)
  const nonstandard =
    !!terms.trim() ||
    shortfallTermsNonstandard(
      { shortfallChoiceDays: choiceDays, failedDeliveryFeeClause: feeClause },
      standardTerms,
    ) ||
    NUMERIC_FIELDS.some(
      (field, index) =>
        numeric[index] != null &&
        numeric[index] !== "" &&
        standardTerms?.[field] != null &&
        Number(numeric[index]) !== standardTerms[field],
    );
  const errors = form.formState.errors;
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="sr-only">{L.terms}</legend>
      {nonstandard && <StatusBadge domain="order" status="Nonstandard" />}
      <FormField
        id="contract-special-terms"
        label={L.specialTerms}
        error={errors.specialTerms?.message}
      >
        <Textarea
          {...form.register("specialTerms")}
          {...fieldA11y("contract-special-terms", errors.specialTerms?.message)}
          maxLength={LIMITS.specialTerms}
          className={FORM_INPUT_CLASS}
        />
        <p className="text-ink-tertiary text-right text-xs tabular-nums" aria-live="polite">
          {terms.length} / {LIMITS.specialTerms}
        </p>
      </FormField>
      <div className="grid gap-3 sm:grid-cols-3">
        {NUMERIC_FIELDS.map((name) => (
          <FormField
            key={name}
            id={`contract-${name}`}
            label={L[name]}
            error={errors[name]?.message}
            // P7 (GT-18): giữ tên ô, giải thích nghĩa mới — ngưỡng thiếu nhỏ khi giao
            hint={name === "quantityTolerancePercent" ? L.quantityToleranceHint : undefined}
          >
            <Input
              {...form.register(name)}
              {...fieldA11y(
                `contract-${name}`,
                errors[name]?.message,
                name === "quantityTolerancePercent",
              )}
              inputMode="numeric"
              placeholder={standardTerms?.[name] != null ? String(standardTerms[name]) : undefined}
              className={FORM_INPUT_CLASS}
            />
          </FormField>
        ))}
      </div>
      <ContractShortfallTermsFields form={form} standardTerms={standardTerms} />
    </fieldset>
  );
}

/** Người ký hai bên (F7 / L14) — phần "Người ký" của form soạn, cuối cùng (kế hoạch 2). */
export function ContractSignersFields({
  form,
  parties,
}: {
  form: TermsForm;
  /** Hai bên của hợp đồng — người đại diện để đối chiếu người ký (F7). */
  parties?: Pick<SalesContract, "seller" | "buyer">;
}) {
  const signerValues = useWatch({ control: form.control, name: SIGNER_FIELDS });
  const warnings = signerWarnings(signerValues, parties);
  const errors = form.formState.errors;
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="sr-only">{L.signers}</legend>
      {/* Three columns: the seller's name, title and authorization, then the buyer's name and title under them */}
      <div className="grid gap-3 sm:grid-cols-3">
        {SIGNER_FIELDS.map((name) => (
          <FormField
            key={name}
            id={`contract-${name}`}
            label={L[name]}
            error={errors[name]?.message}
            hint={
              warnings[name] ? (
                <span className="text-warning-ink">{warnings[name]}</span>
              ) : undefined
            }
          >
            <Input
              {...form.register(name)}
              {...fieldA11y(`contract-${name}`, errors[name]?.message, !!warnings[name])}
              maxLength={name === "authorizationRef" ? LIMITS.authorization : LIMITS.signer}
              className={FORM_INPUT_CLASS}
            />
          </FormField>
        ))}
      </div>
    </fieldset>
  );
}

/** Cả hai phần (điều khoản rồi người ký) — dùng khi không cần chia theo thứ tự soạn. */
export function ContractTermsEditor({
  form,
  standardTerms,
  parties,
}: {
  standardTerms?: SalesContract["standardTerms"];
  form: TermsForm;
  parties?: Pick<SalesContract, "seller" | "buyer">;
}) {
  return (
    <>
      <ContractTermsFields form={form} standardTerms={standardTerms} />
      <ContractSignersFields form={form} parties={parties} />
    </>
  );
}
