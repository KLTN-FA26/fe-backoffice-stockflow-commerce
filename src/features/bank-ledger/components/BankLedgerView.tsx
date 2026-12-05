"use client";

import { useRef, useState } from "react";

import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";
import { BANK_LEDGER_PERMISSIONS } from "@/constants/permissions";

import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { Skeleton } from "@/components/shared/Skeleton";
import { LoadFailed, PeriodFilter, periodErrorText, useFinancePeriod } from "@/features/reporting";

import { useBankLedger } from "../queries";

import { LedgerChecks } from "./LedgerChecks";
import { LedgerHeader } from "./LedgerHeader";
import { LedgerPanels } from "./LedgerPanels";
import { LedgerTable } from "./LedgerTable";
import { LedgerTiles } from "./LedgerTiles";
import { OpeningDialog } from "./OpeningDialog";
import { useLedgerFilters } from "./useLedgerFilters";

import type { LedgerRowFilter } from "../selectors";
import type { LedgerPanel } from "./LedgerPanels";

const L = BANK_LEDGER_LABELS;

const COPY = {
  pageTitle: L.pageTitle,
  notFoundTitle: L.notFoundTitle,
  notFoundDescription: L.notFoundDescription,
  forbiddenDescription: L.forbiddenDescription,
  noReadDescription: L.noReadDescription,
};

function BankLedgerContent() {
  // UI-only: BE kiểm lại `payment-bank-ledger:READ` / `:UPDATE` / `:EXPORT` (@RequiresPermission)
  const canRead = useCan(BANK_LEDGER_PERMISSIONS.read);
  const canUpdate = useCan(BANK_LEDGER_PERMISSIONS.update);
  const period = useFinancePeriod();
  const filters = useLedgerFilters();
  const query = useBankLedger(period.range, canRead);
  const [panel, setPanel] = useState<LedgerPanel | null>(null);
  const [entering, setEntering] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const range = period.range;
  const showRows = () => tableRef.current?.scrollIntoView?.({ block: "start" });
  const showFiltered = (filter: LedgerRowFilter) => {
    filters.setFilter(filter);
    setPanel(null);
    showRows();
  };
  const ledger = query.data;
  const periodError = periodErrorText(period.period.error);

  if (!canRead) return <LoadErrorState error={null} kind="no-read" copy={COPY} />;
  return (
    <div className="surface-soft space-y-3">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <PeriodFilter state={period} />
      {range && query.isPending && <Skeleton className="h-[160px] w-full" aria-busy="true" />}
      {range && query.isError && <LoadFailed onRetry={() => void query.refetch()} />}
      {!range && periodError && <p className="text-ink-secondary text-sm">{L.period.invalid}</p>}
      {range && ledger && (
        <>
          <LedgerHeader
            account={ledger.account}
            range={range}
            onEnterOpening={() => setEntering(true)}
          />
          <LedgerTiles
            ledger={ledger}
            canEnterOpening={canUpdate && ledger.account.accountNumber !== null}
            filters={filters}
            onOpenPanel={setPanel}
            onEnterOpening={() => setEntering(true)}
            onShowRows={showRows}
          />
          <div ref={tableRef}>
            <LedgerTable rows={ledger.rows} filters={filters} />
          </div>
          <LedgerChecks ledger={ledger} onOpen={setPanel} />
          <LedgerPanels
            panel={panel}
            ledger={ledger}
            range={range}
            canEnterOpening={canUpdate && ledger.account.accountNumber !== null}
            onClose={() => setPanel(null)}
            onEnterOpening={() => {
              setPanel(null);
              setEntering(true);
            }}
            onShowRows={showFiltered}
          />
          <OpeningDialog
            open={entering}
            defaultDay={range.from}
            onClose={() => setEntering(false)}
          />
        </>
      )}
    </div>
  );
}

/**
 * Sổ dòng tiền (duyệt 05/12; BE `GET /bank-ledger`): tài khoản ngân hàng nhận tiền của công ty trong một kỳ — số dư đầu kỳ
 * (Kế toán nhập theo sao kê), tiền vào, tiền ra, số dư cuối kỳ; từng giao dịch SePay gửi về với số dư sau mỗi dòng; bốn phép
 * đối chiếu. Mọi con số / dòng bấm được xuống chi tiết. Cổng trang: `payment-bank-ledger:VIEW_PAGE`; đọc cần thêm `:READ`.
 */
export function BankLedgerView() {
  return (
    <PermissionBoundary permissions={[BANK_LEDGER_PERMISSIONS.viewPage]} variant="list">
      <BankLedgerContent />
    </PermissionBoundary>
  );
}
