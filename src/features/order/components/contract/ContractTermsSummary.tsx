import { CONTRACT_ESIGN_LABELS as L } from "@/constants/contract-esign";

import { formatDate } from "@/lib/format/date";

import {
  SIGNER_WARNING_FIELD,
  signerWarningText,
  signingPending,
} from "../../sales-contract-signers";

import type { SalesContract } from "../../sales-contract-schemas";

type Signer = SalesContract["sellerSigner"];

function SignerLine({ side, signer }: { side: string; signer: Signer }) {
  return (
    <p>
      <span className="text-ink-secondary">{side}: </span>
      <span className="text-ink-primary font-medium">{signer?.name ?? "—"}</span>
      <span className="text-ink-secondary"> · {signer?.title ?? "—"}</span>
      {signer?.authorizationRef && (
        <span className="text-ink-secondary"> · Giấy uỷ quyền: {signer.authorizationRef}</span>
      )}
    </p>
  );
}

/**
 * Điều khoản, người ký, hạn ký của hợp đồng. "Hạn ký" chỉ khi hợp đồng còn chờ ký (L16). Cảnh báo người ký của BE (F7 /
 * L14: chức vụ trông như tên người, thiếu số uỷ quyền) hiện ngay dưới — không chặn.
 */
export function ContractTermsSummary({ contract }: { contract: SalesContract }) {
  const showSignBy = !!contract.signBy && signingPending(contract);
  const warnings = [
    ...new Set(
      (contract.signerWarnings ?? [])
        .filter((warning) => warning.field in SIGNER_WARNING_FIELD)
        .flatMap((warning) => {
          const text = signerWarningText(warning.code);
          const side = warning.field.startsWith("seller") ? "Bên bán" : "Bên mua";
          return text ? [`${side}: ${text}`] : [];
        }),
    ),
  ];
  if (contract.termsReview == null && contract.specialTerms == null && !showSignBy) return null;
  return (
    <div className="text-ink-secondary space-y-2 text-sm">
      <h3 className="text-ink-primary font-semibold">{L.terms}</h3>
      {contract.specialTerms && (
        <p className="text-ink-primary break-words whitespace-pre-wrap">{contract.specialTerms}</p>
      )}
      <dl className="grid gap-2 sm:grid-cols-3">
        {(["penaltyPercent", "quantityTolerancePercent", "warrantyMonths"] as const).map(
          (field) => (
            <div key={field}>
              <dt className="text-[0.8125rem]">{L[field]}</dt>
              <dd className="text-ink-primary font-medium tabular-nums">
                {contract[field] ?? contract.standardTerms?.[field] ?? "—"}
              </dd>
            </div>
          ),
        )}
      </dl>
      {(contract.sellerSigner || contract.buyerSigner) && (
        <>
          <h3 className="text-ink-primary font-semibold">{L.signers}</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <SignerLine side="Bên bán" signer={contract.sellerSigner} />
            <SignerLine side="Bên mua" signer={contract.buyerSigner} />
          </div>
          {warnings.map((text) => (
            <p key={text} className="text-warning-ink text-xs">
              {text}
            </p>
          ))}
        </>
      )}
      {showSignBy && contract.signBy && (
        <p>
          Hạn ký:{" "}
          <span className="text-ink-primary font-medium tabular-nums">
            {formatDate(contract.signBy)}
          </span>
        </p>
      )}
    </div>
  );
}
