"use client";

import { useId, useState } from "react";

import { CONTRACT_ESIGN_LABELS as L } from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { formatDateTime } from "@/lib/format/date";

import { DocumentHead } from "@/components/shared/DocumentSheet";
import { MoreToggle } from "@/components/shared/MoreToggle";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { useContractSignatures } from "../../sales-contract-esign-queries";
import { signedByRepresentatives, signingPending } from "../../sales-contract-signers";

import { ContractPart } from "./ContractPart";
import { ContractSignatureEvidence } from "./ContractSignatureEvidence";
import { ContractSignerColumn } from "./ContractSignerColumn";

import type { SalesContract } from "../../sales-contract-schemas";

const G = ORDER_CONTRACT_LABELS.signature;

/**
 * Who signs for each side, the seller on the left as in the head, and once the contract is out, whether they did. The
 * technical side stays behind "Chi tiết xác thực" (giao diện 05/12). Nobody can sign a draft yet: it has the signers alone,
 * and only when they are not the representatives the head names.
 */
export function ContractSigners({
  orderId,
  contract,
}: {
  orderId: string;
  contract: SalesContract;
}) {
  const query = useContractSignatures(orderId);
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const draft = contract.status === "DRAFT";
  const view = query.data;
  const signed = !!view?.customer || !!view?.company;
  const hasEvidence = signed || !!view?.documentSha256 || !!view?.verificationCode;
  const failed = query.isError && !draft;
  const named = !!contract.sellerSigner || !!contract.buyerSigner;
  // `null`: a BE that keeps no signatures at all
  if (!named && !failed && (draft ? !hasEvidence : view === null)) return null;
  if (draft && !hasEvidence && signedByRepresentatives(contract)) return null;
  const awaited = !draft && signingPending(contract);
  const unsigned =
    query.isPending && !draft ? (
      <Skeleton className="h-5 w-32" />
    ) : view && (signed || awaited) ? (
      <span className="text-ink-tertiary font-normal">{G.notSigned}</span>
    ) : null;
  return (
    <ContractPart
      title={L.signers}
      actions={
        hasEvidence && (
          <MoreToggle
            label={G.details}
            openLabel={G.hide}
            open={open}
            onOpenChange={setOpen}
            controls={detailsId}
          />
        )
      }
    >
      <DocumentHead label={L.signers} columns={2}>
        <ContractSignerColumn
          contract={contract}
          side="seller"
          signature={view?.company}
          unsigned={unsigned}
        />
        <ContractSignerColumn
          contract={contract}
          side="buyer"
          signature={view?.customer}
          // The contract itself knows when the customer signed, should the signatures not say
          unsigned={
            contract.customerSignedAt
              ? G.signed(formatDateTime(contract.customerSignedAt))
              : unsigned
          }
        />
      </DocumentHead>
      {/* A contract signed before signatures were kept one by one has none to show for either side */}
      {view && !signed && !draft && !awaited && (
        <p className="text-ink-tertiary px-4 pb-4 text-sm">{G.none}</p>
      )}
      {failed && (
        <div className="px-4 pb-4">
          <Notice tone="warning">
            {G.loadError}{" "}
            <Button variant="link" size="sm" onClick={() => void query.refetch()}>
              {G.retry}
            </Button>
          </Notice>
        </div>
      )}
      {view && hasEvidence && open && <ContractSignatureEvidence id={detailsId} view={view} />}
    </ContractPart>
  );
}
