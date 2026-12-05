"use client";

import { FileSpreadsheet, PencilLine } from "lucide-react";

import { BANK_LEDGER_EXPORT_FALLBACK_NAME } from "@/constants/bank-ledger";
import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";
import { BANK_LEDGER_PERMISSIONS } from "@/constants/permissions";

import { useCan } from "@/lib/auth/components/Can";

import { MONO } from "@/features/reporting";
import { Button } from "@/components/ui/button";

import { useExportBankLedger } from "../mutations";

import type { DateRange } from "@/lib/date-range";
import type { BankLedger } from "../types";

const L = BANK_LEDGER_LABELS;

/**
 * Đầu sổ: ngân hàng + số tài khoản nhận tiền của công ty; "Xuất Excel" (`payment-bank-ledger:EXPORT`) và "Nhập số dư đầu kỳ"
 * (`:UPDATE`). Hai nút thôi nên không gom menu (mục 24: từ 3 nút mới gom "nút chính + ▾"). Lỗi xuất hiện ngay cạnh nút.
 */
export function LedgerHeader({
  account,
  range,
  onEnterOpening,
}: {
  account: BankLedger["account"];
  range: DateRange;
  onEnterOpening: () => void;
}) {
  const canExport = useCan(BANK_LEDGER_PERMISSIONS.export);
  const canUpdate = useCan(BANK_LEDGER_PERMISSIONS.update);
  const exportFile = useExportBankLedger();
  const configured = account.accountNumber !== null;
  return (
    <div className="border-border-default bg-bg-surface flex flex-wrap items-center justify-between gap-3 rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-[var(--card-shadow)]">
      <div className="min-w-0">
        <h2 className="text-ink-primary text-base font-semibold">
          {configured ? (account.bankName ?? L.account.title) : L.account.title}
        </h2>
        <p className="text-ink-secondary text-[0.8125rem]">
          {configured ? (
            <>
              {L.account.numberPrefix} <span className={MONO}>{account.accountNumber}</span>
            </>
          ) : (
            L.account.notConfigured
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {exportFile.isError && (
          <p role="alert" className="text-danger text-xs">
            {L.actions.exportFailed}
          </p>
        )}
        {canUpdate && configured && (
          <Button type="button" size="sm" variant="outline" onClick={onEnterOpening}>
            <PencilLine className="size-3.5" aria-hidden />
            {L.actions.enterOpening}
          </Button>
        )}
        {canExport && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={exportFile.isPending}
            onClick={() =>
              exportFile.mutate({ range, fallbackName: BANK_LEDGER_EXPORT_FALLBACK_NAME })
            }
          >
            <FileSpreadsheet className="size-3.5" aria-hidden />
            {exportFile.isPending ? L.actions.exporting : L.actions.export}
          </Button>
        )}
      </div>
    </div>
  );
}
