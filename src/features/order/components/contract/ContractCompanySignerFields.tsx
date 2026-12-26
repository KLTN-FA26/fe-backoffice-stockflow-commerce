"use client";

import {
  CONTRACT_ESIGN_LABELS as L,
  CONTRACT_ESIGN_LIMITS as LIMITS,
} from "@/constants/contract-esign";

import { formatDate } from "@/lib/format/date";

import { Fact, FactGrid } from "@/components/shared/DetailPanel";
import { FormField, FORM_INPUT_CLASS } from "@/components/shared/FormField";
import { Notice } from "@/components/shared/Notice";
import { Input } from "@/components/ui/input";

import { certificateName } from "../../sales-contract-esign-rules";

import type { CompanyCertificate } from "../../sales-contract-esign-schemas";

const C = L.certificate;

function validity({ notBefore, notAfter }: CompanyCertificate): string | null {
  if (notBefore && notAfter) return C.between(formatDate(notBefore), formatDate(notAfter));
  if (notAfter) return C.until(formatDate(notAfter));
  return notBefore ? C.from(formatDate(notBefore)) : null;
}

/** The certificate the company signs with; whatever the BE leaves out is not drawn. */
function CertificateFacts({ certificate }: { certificate: CompanyCertificate }) {
  const facts = [
    { label: C.subject, value: certificate.subject && certificateName(certificate.subject) },
    { label: C.issuer, value: certificate.issuer && certificateName(certificate.issuer) },
    { label: C.validity, value: validity(certificate) },
    { label: C.serial, value: certificate.serial, code: true },
  ].filter(({ value }) => value);
  if (facts.length === 0) return null;
  return (
    <FactGrid columns={2}>
      {facts.map(({ label, value, code }) => (
        <Fact key={label} label={label} mono={code}>
          {code ? <span className="break-all">{value}</span> : value}
        </Fact>
      ))}
    </FactGrid>
  );
}

export function ContractCompanySignerFields({
  name,
  setName,
  title,
  setTitle,
  company,
}: {
  name: string;
  setName: (value: string) => void;
  title: string;
  setTitle: (value: string) => void;
  company: CompanyCertificate | null | undefined;
}) {
  return (
    <div className="space-y-3">
      <FormField id="company-signer-name" label={L.sellerSignerName}>
        <Input
          id="company-signer-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={LIMITS.companySigner}
          className={FORM_INPUT_CLASS}
        />
      </FormField>
      <FormField id="company-signer-title" label={L.sellerSignerTitle}>
        <Input
          id="company-signer-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={LIMITS.companySigner}
          className={FORM_INPUT_CLASS}
        />
      </FormField>
      {company && <CertificateFacts certificate={company} />}
      {(!company || company.testCertificate) && (
        <Notice tone="warning">
          {company?.testCertificate ? L.testWarning : L.certificateMissing}
        </Notice>
      )}
      <Notice tone="info">{L.fourEyes}</Notice>
    </div>
  );
}
