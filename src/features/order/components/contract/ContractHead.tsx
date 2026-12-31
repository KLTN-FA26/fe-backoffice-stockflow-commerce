"use client";

import { CONTRACT_ESIGN_LABELS } from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { useAssignableSales } from "@/lib/references/sales-agents";

import { DocumentColumn, DocumentHead, DocumentRow } from "@/components/shared/DocumentSheet";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import { signingPending } from "../../sales-contract-signers";

import type { SalesContract } from "../../sales-contract-schemas";
import type { Order } from "../../types";

const S = ORDER_CONTRACT_LABELS.section;
const R = CONTRACT_ESIGN_LABELS.termsReview;

/** One party of the contract as the paper names it; what its profile does not have is left out. */
function PartyColumn({ title, party }: { title: string; party: SalesContract["seller"] }) {
  return (
    <DocumentColumn label={title}>
      <DocumentRow label={title} strong>
        {party.name}
      </DocumentRow>
      {party.taxCode && (
        <DocumentRow label={S.taxCode}>
          <span className={FACT_CODE_CLASS}>{party.taxCode}</span>
        </DocumentRow>
      )}
      {party.representative && (
        <DocumentRow label={S.representative}>
          {party.representative}
          {party.representativeTitle && (
            <span className="text-ink-secondary block text-[0.8125rem] font-normal">
              {party.representativeTitle}
            </span>
          )}
        </DocumentRow>
      )}
      {party.address && <DocumentRow label={S.address}>{party.address}</DocumentRow>}
    </DocumentColumn>
  );
}

/**
 * What happened to the contract so far (sent, to be signed by, signed, the file), read as the BE has it. Its total is
 * named only when it is NOT the order's (an order changed after signing): otherwise that figure already stands on the page.
 * "Hạn ký" only while a signature is awaited (L16). Whoever asked for the terms review is looked up by name (the BE gives an
 * id) and left out when not found. When the customer signed stands beside their signature (`ContractSigners`).
 */
function useContractMilestones(contract: SalesContract, order: Pick<Order, "totalAmount">) {
  const asked = contract.termsReview === "PENDING" ? contract.termsReviewDetail : null;
  const sales = useAssignableSales(!!asked?.requestedBy);
  const { totalAmount, currency } = contract.totals;
  const rows: [label: string, value: string | null | undefined][] = [
    [S.total, totalAmount !== order.totalAmount ? formatMoney(totalAmount, currency) : null],
    [R.requestedAt, asked?.requestedAt && formatDateTime(asked.requestedAt)],
    [R.requestedBy, sales.options?.find((one) => one.userId === asked?.requestedBy)?.name],
    [S.sentAt, contract.sentAt && formatDateTime(contract.sentAt)],
    [
      CONTRACT_ESIGN_LABELS.signBy,
      signingPending(contract) && contract.signBy ? formatDate(contract.signBy) : null,
    ],
    [S.signedOn, contract.signedOn && formatDate(contract.signedOn)],
    [S.signedFile, contract.signedFileName],
    [S.cancellationReason, contract.cancellationReason],
  ];
  return rows.filter(([, value]) => !!value);
}

/** The head of the contract: the seller, the buyer, and once something happened to it, when. */
export function ContractHead({
  contract,
  order,
}: {
  contract: SalesContract;
  order: Pick<Order, "totalAmount">;
}) {
  const milestones = useContractMilestones(contract, order);
  return (
    <DocumentHead label={S.parties} columns={milestones.length > 0 ? 3 : 2}>
      <PartyColumn title={S.seller} party={contract.seller} />
      <PartyColumn title={S.buyer} party={contract.buyer} />
      {milestones.length > 0 && (
        <DocumentColumn label={S.milestones}>
          {milestones.map(([label, value]) => (
            <DocumentRow key={label} label={label}>
              {value}
            </DocumentRow>
          ))}
        </DocumentColumn>
      )}
    </DocumentHead>
  );
}
