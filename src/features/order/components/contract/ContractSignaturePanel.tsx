"use client";

import { useId, useState } from "react";

import { CONTRACT_ESIGN_LABELS as L } from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { formatDateTime } from "@/lib/format/date";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { EmailText } from "@/components/shared/EmailText";
import { MoreToggle } from "@/components/shared/MoreToggle";
import { Notice } from "@/components/shared/Notice";
import { StatusTag } from "@/components/shared/StatusTag";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { useContractSignatures } from "../../sales-contract-esign-queries";
import { formatContractVerificationCode } from "../../sales-contract-esign-rules";

import type { ContractInspection, ContractSignatures } from "../../sales-contract-esign-schemas";

const G = ORDER_CONTRACT_LABELS.signature;
const S = ORDER_CONTRACT_LABELS.section;
const MONO = "font-[family-name:var(--font-mono)]";

type Signature = NonNullable<ContractSignatures["customer"]>;

/** Hai bên theo thứ tự ký: khách (bên mua) trước, công ty (bên bán) sau. */
const SIDES = [
  ["customer", S.buyer],
  ["company", S.seller],
] as const;

/** Kết quả kiểm bản ký số do BE đọc — mỗi kết quả một nhãn ngắn. */
export function ContractInspectionBadges({ inspection }: { inspection: ContractInspection }) {
  if (inspection.kind !== "DIGITAL" && inspection.kind !== "SCAN")
    return <StatusTag tone="danger">Không đọc được chữ ký số</StatusTag>;
  const digital = inspection.kind === "DIGITAL";
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {inspection.kind === "SCAN" && <StatusTag>{L.scan}</StatusTag>}
      {digital && inspection.valid && <StatusTag tone="positive">{L.valid}</StatusTag>}
      {digital && inspection.valid === false && (
        <StatusTag tone="danger">Chữ ký số không hợp lệ</StatusTag>
      )}
      {inspection.matchesSentDocument && <StatusTag tone="positive">{L.matches}</StatusTag>}
      {digital && inspection.matchesSentDocument === false && (
        <StatusTag tone="danger">Không khớp bản đã gửi</StatusTag>
      )}
      {digital && inspection.coversWholeDocument === false && (
        <StatusTag tone="danger">Chữ ký không phủ toàn bộ tài liệu</StatusTag>
      )}
      {inspection.chainChecked === false && <StatusTag tone="warning">{L.chain}</StatusTag>}
    </span>
  );
}

/** Thẻ một bên: người ký, chức vụ, thời điểm, trạng thái xác minh — không có chi tiết kỹ thuật. */
function SignatureCard({ title, party }: { title: string; party: Signature | null | undefined }) {
  const verified = !!party && !!(party.otpVerified || party.testCertificate || party.inspection);
  return (
    <section aria-label={title} className="min-w-0 space-y-3">
      <h3 className="text-ink-secondary text-xs font-semibold">{title}</h3>
      {!party ? (
        <p className="text-ink-tertiary text-sm">{G.notSigned}</p>
      ) : (
        <>
          <FactGrid columns={2}>
            <Fact label={G.signer}>{party.signerName ?? "—"}</Fact>
            <Fact label={G.signerTitle}>{party.signerTitle ?? "—"}</Fact>
            <Fact label={G.signedAt}>{party.signedAt ? formatDateTime(party.signedAt) : "—"}</Fact>
            {verified && (
              <Fact label={G.verification}>
                <span className="inline-flex flex-wrap gap-1.5">
                  {party.otpVerified && <StatusTag tone="positive">{G.otp}</StatusTag>}
                  {party.testCertificate && <StatusTag tone="warning">{L.test}</StatusTag>}
                  {party.inspection && <ContractInspectionBadges inspection={party.inspection} />}
                </span>
              </Fact>
            )}
          </FactGrid>
          {party.testCertificate && <p className="text-warning-ink text-xs">{G.testShort}</p>}
        </>
      )}
    </section>
  );
}

/** Chi tiết kỹ thuật của một bên (email, IP, chứng thư) — chỉ hiện trong mục thu gọn. */
function SignatureEvidence({ party }: { party: Signature }) {
  return (
    <FactGrid columns={2}>
      {party.email && (
        <Fact label={G.email}>
          <EmailText email={party.email} />
        </Fact>
      )}
      {party.ip && (
        <Fact label={G.ip} mono>
          {party.ip}
        </Fact>
      )}
      {party.certificateSubject && (
        <Fact label={G.certSubject} wide>
          <span className={`${MONO} text-xs font-normal break-all`}>
            {party.certificateSubject}
          </span>
        </Fact>
      )}
      {party.certificateIssuer && (
        <Fact label={G.certIssuer} wide>
          <span className={`${MONO} text-xs font-normal break-all`}>{party.certificateIssuer}</span>
        </Fact>
      )}
      {party.inspection?.signers?.map((signer, index) => (
        <Fact key={signer.serial ?? index} label={G.certSubject} wide>
          <span className={`${MONO} block text-xs font-normal break-all`}>
            {[signer.subject, signer.issuer].filter(Boolean).join(" · ")}
          </span>
          {(signer.notAfter || signer.certificateValidAtSigning != null) && (
            <span className="text-ink-secondary block text-xs font-normal">
              {signer.notAfter && `${G.certExpires}: ${formatDateTime(signer.notAfter)}`}
              {signer.notAfter && signer.certificateValidAtSigning != null && " · "}
              {signer.certificateValidAtSigning != null &&
                `${G.certAtSigning}: ${signer.certificateValidAtSigning ? G.certValid : G.certInvalid}`}
            </span>
          )}
        </Fact>
      ))}
    </FactGrid>
  );
}

/**
 * Khối "Chữ ký" (giao diện 05/12): hai thẻ đối xứng Bên mua / Bên bán — người ký · chức vụ, thời điểm ký, xác minh (OTP,
 * chứng thư dùng thử, kết quả kiểm bản ký số) bằng nhãn ngắn. Email, IP, chứng thư, SHA-256, mã xác minh nằm trong mục thu
 * gọn "Chi tiết xác thực", đóng mặc định (backoffice-erp-ui mục 15). Bản nháp chưa ai ký được: chưa có gì thì không vẽ khối.
 */
export function ContractSignaturePanel({
  orderId,
  draft = false,
}: {
  orderId: string;
  /** Hợp đồng còn là bản nháp. */
  draft?: boolean;
}) {
  const query = useContractSignatures(orderId);
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  if (query.data === null) return null;
  if (query.isPending) return draft ? null : <Skeleton className="h-32 w-full" />;
  if (query.isError)
    return (
      <Notice tone="warning">
        {G.loadError}{" "}
        <Button variant="link" size="sm" onClick={() => void query.refetch()}>
          {G.retry}
        </Button>
      </Notice>
    );
  const view = query.data;
  const signed = !!view.customer || !!view.company;
  const hasEvidence = signed || !!view.documentSha256 || !!view.verificationCode;
  if (draft && !hasEvidence) return null;
  return (
    <DetailPanel
      title={G.title}
      actions={
        hasEvidence ? (
          <MoreToggle
            label={G.details}
            openLabel={G.hide}
            open={open}
            onOpenChange={setOpen}
            controls={detailsId}
          />
        ) : undefined
      }
    >
      {!signed ? (
        <p className="text-ink-tertiary text-sm">{G.none}</p>
      ) : (
        <div className="grid grid-cols-2 divide-x divide-(--table-line)">
          {SIDES.map(([key, title], index) => (
            <div key={key} className={index === 0 ? "pr-6" : "pl-6"}>
              <SignatureCard title={title} party={view[key]} />
            </div>
          ))}
        </div>
      )}
      {hasEvidence && (
        <div
          id={detailsId}
          hidden={!open}
          className="mt-4 space-y-4 border-t border-(--table-line) pt-4"
        >
          {open && (
            <>
              {signed && (
                <div className="grid grid-cols-2 divide-x divide-(--table-line)">
                  {SIDES.map(([key, title], index) => {
                    const party = view[key];
                    return (
                      <section
                        key={key}
                        aria-label={`${G.details} · ${title}`}
                        className={index === 0 ? "min-w-0 pr-6" : "min-w-0 pl-6"}
                      >
                        {party && <SignatureEvidence party={party} />}
                      </section>
                    );
                  })}
                </div>
              )}
              {(view.documentSha256 || view.verificationCode) && (
                <FactGrid columns={4}>
                  {view.verificationCode && (
                    <Fact label={G.verificationCode} mono>
                      {formatContractVerificationCode(view.verificationCode)}
                    </Fact>
                  )}
                  {view.documentSha256 && (
                    <Fact label={G.sha256} wide>
                      <span className={`${MONO} text-xs font-normal break-all`}>
                        {view.documentSha256}
                      </span>
                    </Fact>
                  )}
                </FactGrid>
              )}
            </>
          )}
        </div>
      )}
    </DetailPanel>
  );
}
