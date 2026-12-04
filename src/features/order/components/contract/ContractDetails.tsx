"use client";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { formatMoney } from "@/lib/format/money";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";

import { ContractScheduleTables } from "./ContractScheduleTables";
import { ContractTermsSummary } from "./ContractTermsSummary";

import type { ContractInstallmentFigures } from "./ContractScheduleTables";
import type { SalesContract } from "../../sales-contract-schemas";

const S = ORDER_CONTRACT_LABELS.section;

type Party = SalesContract["seller"];

/** Một bên của hợp đồng: tiêu đề nhỏ + lưới 2 cột, hai bên dựng y hệt nhau nên đối xứng. */
function PartyColumn({ title, party }: { title: string; party: Party }) {
  return (
    <section aria-label={title} className="min-w-0 space-y-3">
      <h3 className="text-ink-secondary text-xs font-semibold">{title}</h3>
      <FactGrid columns={2}>
        <Fact label={S.partyName}>{party.name}</Fact>
        <Fact label={S.taxCode} mono>
          {party.taxCode ?? "—"}
        </Fact>
        <Fact label={S.representative}>
          {party.representative ?? "—"}
          {party.representativeTitle && (
            <span className="text-ink-secondary block text-[0.8125rem] font-normal">
              {party.representativeTitle}
            </span>
          )}
        </Fact>
        <Fact label={S.address}>{party.address ?? "—"}</Fact>
      </FactGrid>
    </section>
  );
}

/**
 * Phần đọc của hợp đồng dưới khối tóm tắt (GIAO-DIEN §3.2): Điều khoản (+ người ký) → Lịch giao → Lịch thanh toán → Các
 * bên. Mỗi mục một khung tiêu đề cùng kiểu, cách nhau cùng một nhịp của tab.
 */
export function ContractDetails({
  contract,
  installments,
}: {
  contract: SalesContract;
  installments?: readonly ContractInstallmentFigures[];
}) {
  const money = (amount: number) => formatMoney(amount, contract.totals.currency);
  return (
    <>
      <ContractTermsSummary contract={contract} />
      <ContractScheduleTables contract={contract} money={money} installments={installments} />
      <DetailPanel title={S.parties}>
        <div className="grid grid-cols-2 divide-x divide-(--table-line)">
          <div className="pr-6">
            <PartyColumn title={S.seller} party={contract.seller} />
          </div>
          <div className="pl-6">
            <PartyColumn title={S.buyer} party={contract.buyer} />
          </div>
        </div>
      </DetailPanel>
    </>
  );
}
