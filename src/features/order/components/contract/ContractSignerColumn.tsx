import { CONTRACT_ESIGN_LABELS as L } from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { formatDateTime } from "@/lib/format/date";

import { DocumentColumn, DocumentRow } from "@/components/shared/DocumentSheet";
import { StatusTag } from "@/components/shared/StatusTag";

import { SIGNER_WARNING_FIELD, signerWarningText } from "../../sales-contract-signers";

import { ContractInspectionBadges } from "./ContractInspectionBadges";

import type { ReactNode } from "react";
import type { ContractSignatures } from "../../sales-contract-esign-schemas";
import type { SalesContract } from "../../sales-contract-schemas";

const G = ORDER_CONTRACT_LABELS.signature;
const S = ORDER_CONTRACT_LABELS.section;

type Side = "seller" | "buyer";
type Signature = NonNullable<ContractSignatures["customer"]>;

/** What the BE finds odd about a side's signer (F7 / L14: a title that reads like a name, no authorization): never a block. */
function warningsOf(contract: SalesContract, side: Side): string[] {
  const texts = (contract.signerWarnings ?? [])
    .filter((warning) => warning.field in SIGNER_WARNING_FIELD && warning.field.startsWith(side))
    .flatMap((warning) => signerWarningText(warning.code) ?? []);
  return [...new Set(texts)];
}

/** When a side signed, and what was verified about it (OTP, a trial certificate, the digital signature read). */
function SignatureValue({ signature }: { signature: Signature }) {
  const { signedAt, otpVerified, testCertificate, inspection } = signature;
  return (
    <>
      {signedAt ? G.signed(formatDateTime(signedAt)) : G.signedPlain}
      {(otpVerified || testCertificate || inspection) && (
        <span className="mt-1.5 flex flex-wrap gap-1.5">
          {otpVerified && <StatusTag tone="positive">{G.otp}</StatusTag>}
          {testCertificate && <StatusTag tone="warning">{L.test}</StatusTag>}
          {inspection && <ContractInspectionBadges inspection={inspection} />}
        </span>
      )}
      {testCertificate && (
        <span className="text-warning-ink mt-1 block text-xs font-normal">{G.testShort}</span>
      )}
    </>
  );
}

/**
 * One side of the signers: who signs for it, on what authority, and its signature. The name and title on the signature are
 * said only where they are not the ones the contract has.
 */
export function ContractSignerColumn({
  contract,
  side,
  signature,
  unsigned,
}: {
  contract: SalesContract;
  side: Side;
  signature: Signature | null | undefined;
  /** What stands where the signature would be; nothing while the contract cannot be signed. */
  unsigned: ReactNode;
}) {
  const title = side === "seller" ? S.seller : S.buyer;
  const signer = side === "seller" ? contract.sellerSigner : contract.buyerSigner;
  const name = signer?.name ?? signature?.signerName;
  const position = signer?.name ? signer.title : signature?.signerTitle;
  const value = signature ? <SignatureValue signature={signature} /> : unsigned;
  const { signerName = null, signerTitle = null } = signature ?? {};
  const signedOtherwise =
    !!signer?.name &&
    ((!!signerName && signerName !== signer.name) ||
      (!!signerTitle && signerTitle !== signer.title));
  return (
    <DocumentColumn
      label={`${L.signers} ${title}`}
      note={warningsOf(contract, side).map((text) => (
        <p key={text} className="text-warning-ink text-xs">
          {text}
        </p>
      ))}
    >
      {name && (
        <DocumentRow label={title} strong>
          {name}
          {position && (
            <span className="text-ink-secondary block text-[0.8125rem] font-normal">
              {position}
            </span>
          )}
        </DocumentRow>
      )}
      {signer?.authorizationRef && (
        <DocumentRow label={ORDER_CONTRACT_LABELS.termsPanel.authorization}>
          {signer.authorizationRef}
        </DocumentRow>
      )}
      {value && <DocumentRow label={name ? G.title : title}>{value}</DocumentRow>}
      {signedOtherwise && (
        <DocumentRow label={G.signedBy}>
          {[signerName ?? signer?.name, signerTitle].filter(Boolean).join(" · ")}
        </DocumentRow>
      )}
    </DocumentColumn>
  );
}
