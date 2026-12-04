"use client";

import { CONTRACT_ESIGN_LABELS } from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { Fact, FactGrid } from "@/components/shared/DetailPanel";

import { signingPending } from "../../sales-contract-signers";

import type { SalesContract } from "../../sales-contract-schemas";

const S = ORDER_CONTRACT_LABELS.section;

/**
 * Tóm tắt hợp đồng trong thân khối đầu tab (GIAO-DIEN §3.2, đọc nguyên từ BE): hàng tiền — tiền hàng và phí (L17:
 * `netAmount` đã gồm phí, trước thuế), thuế, tổng có thuế nổi bật — rồi hàng mốc (gửi, hạn ký, ký, file đã ký, lý do huỷ).
 * Cùng lưới 4 cột `FactGrid` với các khối dưới nên nhãn – giá trị thẳng cột. "Hạn ký" chỉ khi còn chờ ký (L16).
 */
export function ContractSummary({ contract }: { contract: SalesContract }) {
  const money = (amount: number) => formatMoney(amount, contract.totals.currency);
  const showSignBy = !!contract.signBy && signingPending(contract);
  const hasDates =
    !!contract.sentAt ||
    showSignBy ||
    !!contract.signedOn ||
    !!contract.customerSignedAt ||
    !!contract.signedFileName ||
    !!contract.cancellationReason;
  return (
    <div className="space-y-4">
      <FactGrid columns={4}>
        <Fact label={S.net} mono>
          {money(contract.totals.netAmount)}
        </Fact>
        <Fact label={S.tax} mono>
          {money(contract.totals.taxAmount)}
        </Fact>
        <Fact label={S.total} mono strong>
          {money(contract.totals.totalAmount)}
        </Fact>
      </FactGrid>
      {hasDates && (
        <div className="border-t border-(--table-line) pt-4">
          <FactGrid columns={4}>
            {contract.sentAt && <Fact label={S.sentAt}>{formatDateTime(contract.sentAt)}</Fact>}
            {showSignBy && contract.signBy && (
              <Fact label={CONTRACT_ESIGN_LABELS.signBy}>{formatDate(contract.signBy)}</Fact>
            )}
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
        </div>
      )}
    </div>
  );
}
