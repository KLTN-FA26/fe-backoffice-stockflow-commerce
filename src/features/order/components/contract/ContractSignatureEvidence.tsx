import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { formatDateTime } from "@/lib/format/date";

import { DocumentColumn, DocumentHead, DocumentRow } from "@/components/shared/DocumentSheet";
import { EmailText } from "@/components/shared/EmailText";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import { formatContractVerificationCode } from "../../sales-contract-esign-rules";

import type { ReactNode } from "react";
import type { ContractSignatures } from "../../sales-contract-esign-schemas";

const G = ORDER_CONTRACT_LABELS.signature;
const S = ORDER_CONTRACT_LABELS.section;

type Signature = NonNullable<ContractSignatures["customer"]>;

/** A certificate's name, a digest: long technical text, small and broken anywhere. */
function Code({ children }: { children: ReactNode }) {
  return (
    <span className={`${FACT_CODE_CLASS} block text-xs font-normal break-all`}>{children}</span>
  );
}

/** What proves one party's signature: e-mail, address, certificate. */
function PartyEvidence({ party }: { party: Signature }) {
  return (
    <>
      {party.email && (
        <DocumentRow label={G.email}>
          <EmailText email={party.email} />
        </DocumentRow>
      )}
      {party.ip && (
        <DocumentRow label={G.ip}>
          <span className={FACT_CODE_CLASS}>{party.ip}</span>
        </DocumentRow>
      )}
      {party.certificateSubject && (
        <DocumentRow label={G.certSubject}>
          <Code>{party.certificateSubject}</Code>
        </DocumentRow>
      )}
      {party.certificateIssuer && (
        <DocumentRow label={G.certIssuer}>
          <Code>{party.certificateIssuer}</Code>
        </DocumentRow>
      )}
      {party.inspection?.signers?.map((signer, index) => (
        <DocumentRow key={signer.serial ?? index} label={G.certSubject}>
          <Code>{[signer.subject, signer.issuer].filter(Boolean).join(" · ")}</Code>
          {(signer.notAfter || signer.certificateValidAtSigning != null) && (
            <span className="text-ink-secondary block text-xs font-normal">
              {signer.notAfter && `${G.certExpires}: ${formatDateTime(signer.notAfter)}`}
              {signer.notAfter && signer.certificateValidAtSigning != null && " · "}
              {signer.certificateValidAtSigning != null &&
                `${G.certAtSigning}: ${signer.certificateValidAtSigning ? G.certValid : G.certInvalid}`}
            </span>
          )}
        </DocumentRow>
      ))}
    </>
  );
}

/** The technical side of the signatures, opened on demand under the two signers (backoffice-erp-ui B15). */
export function ContractSignatureEvidence({ id, view }: { id: string; view: ContractSignatures }) {
  return (
    <div id={id} className="divide-y divide-(--table-line) border-t border-(--table-line)">
      {(view.customer || view.company) && (
        <DocumentHead label={G.details} columns={2}>
          <DocumentColumn label={`${G.details} · ${S.seller}`}>
            {view.company && <PartyEvidence party={view.company} />}
          </DocumentColumn>
          <DocumentColumn label={`${G.details} · ${S.buyer}`}>
            {view.customer && <PartyEvidence party={view.customer} />}
          </DocumentColumn>
        </DocumentHead>
      )}
      {(view.verificationCode || view.documentSha256) && (
        <DocumentColumn label={G.document}>
          {view.verificationCode && (
            <DocumentRow label={G.verificationCode}>
              <span className={FACT_CODE_CLASS}>
                {formatContractVerificationCode(view.verificationCode)}
              </span>
            </DocumentRow>
          )}
          {view.documentSha256 && (
            <DocumentRow label={G.sha256}>
              <Code>{view.documentSha256}</Code>
            </DocumentRow>
          )}
        </DocumentColumn>
      )}
    </div>
  );
}
