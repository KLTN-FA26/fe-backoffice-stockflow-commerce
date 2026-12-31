"use client";

import { useWatch } from "react-hook-form";

import {
  CONTRACT_ESIGN_LABELS as L,
  CONTRACT_ESIGN_LIMITS as LIMITS,
} from "@/constants/contract-esign";
import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { DocumentColumn, DocumentHead, DocumentRow } from "@/components/shared/DocumentSheet";
import { FORM_INPUT_CLASS, fieldA11y } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import { SIGNER_FIELDS } from "../../contract-draft";
import { titleLooksLikeName } from "../../sales-contract-signers";
import { DraftSection } from "./DraftSection";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormOutput, ContractFormValues } from "../../sales-contract-form";
import type { SalesContract } from "../../sales-contract-schemas";
import type { DraftSectionState } from "./DraftSection";

const S = ORDER_CONTRACT_LABELS.section;
const W = ORDER_CONTRACT_LABELS.signers;
const F = CONTRACT_FORM_LABELS.signers;
const TITLE = CONTRACT_DRAFTING_LABELS.sections.signers;
type SignerField = (typeof SIGNER_FIELDS)[number];

const SIDES = [
  {
    party: "seller",
    title: S.seller,
    fields: [
      ["sellerSignerName", F.name],
      ["sellerSignerTitle", F.title],
      ["authorizationRef", F.authorization],
    ],
  },
  {
    party: "buyer",
    title: S.buyer,
    fields: [
      ["buyerSignerName", F.name],
      ["buyerSignerTitle", F.title],
    ],
  },
] as const satisfies readonly {
  party: "seller" | "buyer";
  title: string;
  fields: readonly (readonly [SignerField, string])[];
}[];

/**
 * Cảnh báo mềm của người ký khi đang gõ (F7 / L14, không chặn lưu — BE kiểm lại và trả `signerWarnings`): chức vụ trông như
 * tên người; người ký bên bán khác người đại diện mà chưa có số giấy uỷ quyền.
 */
function signerWarnings(
  values: readonly (string | null | undefined)[],
  parties: Pick<SalesContract, "seller" | "buyer">,
): Partial<Record<SignerField, string>> {
  const [sellerName, sellerTitle, authorization, buyerName, buyerTitle] = values.map(
    (value) => value?.trim() ?? "",
  );
  const representative = parties.seller.representative?.trim();
  const names = [sellerName, buyerName, representative, parties.buyer.representative];
  return {
    ...(sellerTitle && titleLooksLikeName(sellerTitle, names)
      ? { sellerSignerTitle: W.titleLooksLikeName }
      : {}),
    ...(buyerTitle && titleLooksLikeName(buyerTitle, names)
      ? { buyerSignerTitle: W.titleLooksLikeName }
      : {}),
    ...(sellerName && representative && sellerName !== representative && !authorization
      ? { authorizationRef: W.sellerWithoutAuthorization }
      : {}),
  };
}

/** Who signs, the two sides facing each other as at the foot of the printed contract (F7 / L14). */
export function ContractSignersFields({
  state,
  form,
  parties,
}: {
  state?: DraftSectionState;
  form: UseFormReturn<ContractFormValues, unknown, ContractFormOutput>;
  /** Hai bên của hợp đồng — người đại diện để đối chiếu người ký (F7). */
  parties: Pick<SalesContract, "seller" | "buyer">;
}) {
  const values = useWatch({ control: form.control, name: SIGNER_FIELDS });
  const warnings = signerWarnings(values, parties);
  const errors = form.formState.errors;
  return (
    <DraftSection section="signers" title={TITLE} {...state}>
      <fieldset className="min-w-0">
        <legend className="sr-only">{TITLE}</legend>
        <DocumentHead label={TITLE} columns={2}>
          {SIDES.map(({ party, title, fields }) => (
            <DocumentColumn key={party} label={title}>
              <DocumentRow label={title} strong>
                {parties[party].name}
              </DocumentRow>
              {fields.map(([name, label]) => {
                const id = `contract-${name}`;
                const warning = warnings[name];
                const error = errors[name]?.message;
                return (
                  <DocumentRow key={name} field label={<label htmlFor={id}>{label}</label>}>
                    <Input
                      {...form.register(name)}
                      {...fieldA11y(id, error, !!warning)}
                      aria-label={L[name]}
                      maxLength={name === "authorizationRef" ? LIMITS.authorization : LIMITS.signer}
                      className={`${FORM_INPUT_CLASS} font-normal`}
                    />
                    {warning && (
                      <p id={`${id}-hint`} className="text-warning-ink mt-1 text-xs font-normal">
                        {warning}
                      </p>
                    )}
                    {error && (
                      <p
                        id={`${id}-error`}
                        role="alert"
                        className="text-danger mt-1 text-xs font-normal"
                      >
                        {error}
                      </p>
                    )}
                  </DocumentRow>
                );
              })}
            </DocumentColumn>
          ))}
        </DocumentHead>
      </fieldset>
    </DraftSection>
  );
}
