"use client";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { Fact, FactGrid } from "@/components/shared/DetailPanel";

import { DEFAULT_RETURN_WINDOW_DAYS } from "../../sales-contract-form";

import { ContractScheduleTables } from "./ContractScheduleTables";
import { ContractTermsSummary } from "./ContractTermsSummary";

import type { ContractInstallmentFigures } from "./ContractScheduleTables";
import type { SalesContract } from "../../sales-contract-schemas";

const S = ORDER_CONTRACT_LABELS.section;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

function Party({ title, party }: { title: string; party: SalesContract["seller"] }) {
  return (
    <Fact label={title}>
      <span className="block">{party.name}</span>
      <span className="text-ink-secondary block font-normal">
        {[party.taxCode && `MST ${party.taxCode}`, party.address].filter(Boolean).join(" · ")}
      </span>
      {party.representative && (
        <span className="text-ink-secondary block font-normal">
          {party.representative}
          {party.representativeTitle ? ` — ${party.representativeTitle}` : ""}
        </span>
      )}
    </Fact>
  );
}

/**
 * Nội dung hợp đồng (GIAO-DIEN §3.2, đọc nguyên từ BE): lưới dữ kiện 4 cột (tiền hàng và phí — L17: `netAmount` đã gồm phí,
 * trước thuế —, thuế, tổng, in mẫu, hạn khiếu nại, các mốc) → điều khoản, người ký → lịch giao, lịch thanh toán → hai bên
 * ở cuối (dữ liệu pháp lý ít khi cần trên màn).
 */
export function ContractSummary({
  contract,
  installments,
}: {
  contract: SalesContract;
  installments?: readonly ContractInstallmentFigures[];
}) {
  const money = (amount: number) => formatMoney(amount, contract.totals.currency);
  return (
    <div className="space-y-5">
      <FactGrid columns={4}>
        <Fact label={S.net}>
          <span className={MONO}>{money(contract.totals.netAmount)}</span>
        </Fact>
        <Fact label={S.tax}>
          <span className={MONO}>{money(contract.totals.taxAmount)}</span>
        </Fact>
        <Fact label={S.total}>
          <strong className={MONO}>{money(contract.totals.totalAmount)}</strong>
        </Fact>
        <Fact label={S.rounds}>
          {contract.freeSampleRounds} {ORDER_CONTRACT_LABELS.terms.rounds.unit}
        </Fact>
        <Fact label={S.returnWindow}>
          {contract.returnWindowDays != null
            ? S.days(contract.returnWindowDays)
            : S.defaultDays(DEFAULT_RETURN_WINDOW_DAYS)}
        </Fact>
        {contract.sentAt && <Fact label={S.sentAt}>{formatDateTime(contract.sentAt)}</Fact>}
        {contract.signedOn && <Fact label={S.signedOn}>{formatDate(contract.signedOn)}</Fact>}
        {contract.customerSignedAt && (
          <Fact label={S.customerSignedAt}>{formatDateTime(contract.customerSignedAt)}</Fact>
        )}
        {contract.signedFileName && <Fact label={S.signedFile}>{contract.signedFileName}</Fact>}
        {contract.cancellationReason && (
          <Fact label={S.cancellationReason}>{contract.cancellationReason}</Fact>
        )}
      </FactGrid>
      <ContractTermsSummary contract={contract} />
      <ContractScheduleTables contract={contract} money={money} installments={installments} />
      <section aria-label={S.parties} className="border-t border-(--table-line) pt-4">
        <FactGrid columns={2}>
          <Party title={S.seller} party={contract.seller} />
          <Party title={S.buyer} party={contract.buyer} />
        </FactGrid>
      </section>
    </div>
  );
}
