import { CONTRACT_ESIGN_LABELS as L } from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { DetailPanel, Fact, FactGrid, FactGroup } from "@/components/shared/DetailPanel";

import { contractDeviations } from "../../sales-contract-deviations";
import { DEFAULT_RETURN_WINDOW_DAYS } from "../../sales-contract-form";
import { SIGNER_WARNING_FIELD, signerWarningText } from "../../sales-contract-signers";
import { termsReviewOutcome } from "../../sales-contract-terms-review";

import type { ContractDeviation } from "../../sales-contract-deviations";
import type { SalesContract } from "../../sales-contract-schemas";

type Signer = SalesContract["sellerSigner"];

const S = ORDER_CONTRACT_LABELS.section;
const T = ORDER_CONTRACT_LABELS.termsPanel;

function SignerFact({ side, signer }: { side: string; signer: Signer }) {
  return (
    <Fact label={side}>
      <span className="block">{signer?.name ?? "—"}</span>
      <span className="text-ink-secondary block text-[0.8125rem] font-normal">
        {signer?.title ?? "—"}
        {signer?.authorizationRef && ` · ${T.authorization}: ${signer.authorizationRef}`}
      </span>
    </Fact>
  );
}

/**
 * Khối "Điều khoản" của hợp đồng: một panel, lưới 4 cột chung với cả tab — in mẫu, hạn khiếu nại, ba điều khoản số (giá trị
 * của hợp đồng, không có thì mặc định cấu hình), thoả thuận riêng; ô nào khác chuẩn thì ghi mức chuẩn ngay dưới (thứ Quản lý
 * kinh doanh duyệt); nhóm "Người ký" bên dưới. Cảnh báo người ký của BE (F7 / L14: chức vụ trông như tên người, thiếu số uỷ
 * quyền) một dòng ngắn dưới nhóm — không chặn.
 */
export function ContractTermsSummary({ contract }: { contract: SalesContract }) {
  const warnings = [
    ...new Set(
      (contract.signerWarnings ?? [])
        .filter((warning) => warning.field in SIGNER_WARNING_FIELD)
        .flatMap((warning) => {
          const text = signerWarningText(warning.code);
          const side = warning.field.startsWith("seller") ? S.seller : S.buyer;
          return text ? [`${side}: ${text}`] : [];
        }),
    ),
  ];
  // BE cũ (chưa có điều khoản ký số) không trả các trường này: khi đó chỉ còn in mẫu và hạn khiếu nại.
  const esignTerms = contract.termsReview != null || contract.specialTerms != null;
  const review = termsReviewOutcome(contract);
  const deviations = contractDeviations(contract);
  const standard = (term: ContractDeviation["term"]) => {
    const deviation = deviations.find((one) => one.term === term);
    return (
      deviation && (
        <span className="text-warning-ink block text-xs font-normal">
          {L.standard(deviation.standard)}
        </span>
      )
    );
  };
  return (
    <DetailPanel
      title={L.terms}
      // A rejected review leads the contract's own strip instead (`ContractNotice`)
      description={
        review?.approved && [review.text, review.note?.label, review.note?.text].join(" ").trim()
      }
    >
      <div className="space-y-4">
        <FactGrid columns={4}>
          <Fact label={S.rounds}>
            {contract.freeSampleRounds} {ORDER_CONTRACT_LABELS.terms.rounds.unit}
          </Fact>
          <Fact label={S.returnWindow}>
            {contract.returnWindowDays != null
              ? S.days(contract.returnWindowDays)
              : S.defaultDays(DEFAULT_RETURN_WINDOW_DAYS)}
          </Fact>
          {esignTerms &&
            (["penaltyPercent", "quantityTolerancePercent", "warrantyMonths"] as const).map(
              (field) => (
                <Fact key={field} label={L[field]}>
                  {contract[field] ?? contract.standardTerms?.[field] ?? "—"}
                  {standard(field)}
                </Fact>
              ),
            )}
          {/* P7 (14 BR-50, GT-27): hợp đồng ký trước 10/12/2026 không có hai ô này — không hiện */}
          {contract.shortfallChoiceDays != null && (
            <Fact label={L.shortfallChoiceDays}>
              {contract.shortfallChoiceDays}
              {standard("shortfallChoiceDays")}
            </Fact>
          )}
          {contract.failedDeliveryFeeClause != null && (
            <Fact label={L.failedDeliveryFeeClause}>
              {contract.failedDeliveryFeeClause ? T.clauseYes : T.clauseNo}
              {standard("failedDeliveryFeeClause")}
            </Fact>
          )}
          {contract.specialTerms && (
            <Fact label={L.specialTerms} wide>
              <span className="whitespace-pre-wrap">{contract.specialTerms}</span>
              {standard("specialTerms")}
            </Fact>
          )}
        </FactGrid>
        {(contract.sellerSigner || contract.buyerSigner) && (
          <FactGroup title={T.signers}>
            <SignerFact side={S.seller} signer={contract.sellerSigner} />
            <SignerFact side={S.buyer} signer={contract.buyerSigner} />
          </FactGroup>
        )}
        {warnings.length > 0 && (
          <div className="-mt-1 space-y-1">
            {warnings.map((text) => (
              <p key={text} className="text-warning-ink text-xs">
                {text}
              </p>
            ))}
          </div>
        )}
      </div>
    </DetailPanel>
  );
}
