"use client";

import { CONTRACT_ESIGN_LABELS } from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { useAssignableSales } from "@/lib/references/sales-agents";
import { Fact, FactGrid } from "@/components/shared/DetailPanel";

import { signingPending } from "../../sales-contract-signers";

import type { SalesContract } from "../../sales-contract-schemas";
import type { Order } from "../../types";

const S = ORDER_CONTRACT_LABELS.section;
const R = CONTRACT_ESIGN_LABELS.termsReview;

/**
 * Tóm tắt hợp đồng trong thân khối đầu tab (GIAO-DIEN §3.2, đọc nguyên từ BE): các mốc (gửi, hạn ký, ký, file đã ký, lý do
 * huỷ). Tổng của hợp đồng chỉ hiện khi KHÁC tổng của đơn (đơn đã sửa sau khi ký): bằng nhau thì con số đó đã ở đầu trang
 * và dưới bảng dòng hàng. "Hạn ký" chỉ khi còn chờ ký (L16). Đang chờ duyệt điều khoản: gửi duyệt lúc nào, ai gửi (BE chỉ trả
 * mã người gửi: tên tra trong danh sách Sale, không tra được thì bỏ ô). Không có gì để nói → không vẽ.
 */
export function ContractSummary({
  contract,
  order,
}: {
  contract: SalesContract;
  order: Pick<Order, "totalAmount">;
}) {
  const asked = contract.termsReview === "PENDING" ? contract.termsReviewDetail : null;
  const sales = useAssignableSales(!!asked?.requestedBy);
  const askedBy = sales.options?.find((one) => one.userId === asked?.requestedBy)?.name;
  const signBy = signingPending(contract) ? contract.signBy : null;
  const differs = contract.totals.totalAmount !== order.totalAmount;
  const facts = [
    differs,
    asked?.requestedAt,
    askedBy,
    contract.sentAt,
    signBy,
    contract.customerSignedAt,
    contract.signedOn,
    contract.signedFileName,
    contract.cancellationReason,
  ];
  if (!facts.some(Boolean)) return null;
  return (
    <FactGrid columns={4}>
      {differs && (
        <Fact label={S.total} strong>
          {formatMoney(contract.totals.totalAmount, contract.totals.currency)}
        </Fact>
      )}
      {asked?.requestedAt && <Fact label={R.requestedAt}>{formatDateTime(asked.requestedAt)}</Fact>}
      {askedBy && <Fact label={R.requestedBy}>{askedBy}</Fact>}
      {contract.sentAt && <Fact label={S.sentAt}>{formatDateTime(contract.sentAt)}</Fact>}
      {signBy && <Fact label={CONTRACT_ESIGN_LABELS.signBy}>{formatDate(signBy)}</Fact>}
      {contract.customerSignedAt && (
        <Fact label={S.customerSignedAt}>{formatDateTime(contract.customerSignedAt)}</Fact>
      )}
      {contract.signedOn && <Fact label={S.signedOn}>{formatDate(contract.signedOn)}</Fact>}
      {contract.signedFileName && <Fact label={S.signedFile}>{contract.signedFileName}</Fact>}
      {contract.cancellationReason && (
        <Fact label={S.cancellationReason} wide>
          {contract.cancellationReason}
        </Fact>
      )}
    </FactGrid>
  );
}
