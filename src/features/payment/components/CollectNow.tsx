"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock } from "lucide-react";

import { CHAT_PERMISSIONS } from "@/constants";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-nav";
import { PAYMENT_LABELS, PAYMENT_LIST_LABELS as LL } from "@/constants/labels-payment";
import {
  PAYMENT_RECEIPT_PERMISSIONS,
  PAYMENT_ROUTES,
  RECEIVABLES_REPORT_PERMISSIONS,
} from "@/constants/payment";
import { formatMoney } from "@/lib/format/money";
import { usePermissionChecker } from "@/lib/auth/components/Can";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ResponsibleToMeSwitch } from "@/components/backoffice/ResponsibleToMeSwitch";
import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { looksAfterCustomers, useWorkProfile } from "@/components/backoffice/work-profiles";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { StatCell, StatStrip } from "@/components/shared/StatStrip";
import { Button } from "@/components/ui/button";

import { COLLECT_KINDS } from "../collect";
import { isSearchTooBroad } from "../search-error";
import { buildCollectColumns } from "./collect-columns";
import { INSTALLMENT_COPY } from "./copy";
import { useRecordedReceipt } from "./ReceiptRecordedNotice";
import { RecordReceiptDialog } from "./RecordReceiptDialog";
import { useCollectState } from "./useCollectState";

import type { Installment } from "../types";
import type { CollectState } from "./useCollectState";

const L = PAYMENT_LABELS.installments.collect;

/** The three groups the page is made of, none counted twice; pressing one keeps only its installments. */
function CollectStrip({ s }: { s: CollectState }) {
  return (
    <section aria-label={L.stripLabel} className="mb-3 space-y-2">
      {s.totals.map(({ currency, sums, dueToday }) => (
        <StatStrip key={currency} columns="grid-cols-1 sm:grid-cols-3">
          {COLLECT_KINDS.map((kind) => {
            const { count, outstanding } = sums[kind];
            return (
              <StatCell
                key={kind}
                label={L.kinds[kind]}
                value={formatMoney(outstanding, currency)}
                note={
                  kind === "soon" && dueToday > 0
                    ? L.countWithToday(count, dueToday)
                    : L.count(count)
                }
                href={s.hrefOf(kind)}
                mono
              />
            );
          })}
        </StatStrip>
      ))}
    </section>
  );
}

function CollectToolbar({ s }: { s: CollectState }) {
  const { profile } = useWorkProfile();
  // The switch draws nothing for whoever looks after no customer: no empty bar under the search either
  const showsMine = s.responsibleToMe || looksAfterCustomers(profile);
  return (
    <ListToolbar
      search={s.search}
      onSearchChange={s.setSearch}
      searchPlaceholder={PAYMENT_LABELS.installments.customerSearch}
      tools={
        showsMine && (
          <ResponsibleToMeSwitch
            checked={s.responsibleToMe}
            onCheckedChange={s.setResponsibleToMe}
          />
        )
      }
      summaryItems={[
        {
          label: L.showing,
          value: s.kind ? L.kinds[s.kind] : LL.all,
          active: s.kind !== null,
          onClear: () => s.setKind(null),
        },
        {
          label: LL.searchMain,
          value: s.search.trim() ? `“${s.search}”` : LL.notUsed,
          active: s.search.trim() !== "",
          onClear: () => s.setSearch(""),
        },
        {
          label: RESPONSIBLE_TO_ME_LABELS.chip,
          value: s.responsibleToMe
            ? RESPONSIBLE_TO_ME_LABELS.chipValue
            : RESPONSIBLE_TO_ME_LABELS.allValue,
          active: s.responsibleToMeChanged,
          onClear: s.resetResponsibleToMe,
        },
      ]}
      onResetAll={s.clearFilters}
      resetDisabled={!s.hasFilters}
    />
  );
}

function CollectTable({ s }: { s: CollectState }) {
  const router = useRouter();
  const can = usePermissionChecker();
  const [recording, setRecording] = useState<Installment | null>(null);
  const recorded = useRecordedReceipt();
  const columns = buildCollectColumns({
    canOpenDebt: can(RECEIVABLES_REPORT_PERMISSIONS.viewPage),
    canOpenChat: can(CHAT_PERMISSIONS.viewPage),
    onRecord: can(PAYMENT_RECEIPT_PERMISSIONS.create) ? setRecording : undefined,
  });
  const customers = s.rows.filter((row) => row.span > 0).length;

  return (
    <>
      {recorded.notice && <div className="mb-3">{recorded.notice}</div>}
      <RefetchBar active={s.isFetching} label={L.refetching} />
      <DataTable
        columns={columns}
        data={s.rows}
        rowKey={(row) => row.installment.installmentId}
        onRowClick={(row) =>
          router.push(PAYMENT_ROUTES.installments.detail(row.installment.installmentId))
        }
        flagRow={(row) => row.installment.overdue}
        caption={s.truncated ? L.truncated(s.rows.length) : L.footer(s.rows.length, customers)}
        allRows
        stickyHeader
        emptyState={
          <EmptyState
            className={IN_TABLE_EMPTY_CLASS}
            icon={<CalendarClock className="size-8" />}
            title={s.hasFilters ? L.noMatch : L.emptyTitle}
            description={s.hasFilters ? undefined : L.emptyDescription}
            action={
              s.hasFilters && (
                <Button type="button" variant="outline" size="sm" onClick={s.clearFilters}>
                  {PAYMENT_LABELS.installments.clearFilters}
                </Button>
              )
            }
          />
        }
      />
      <RecordReceiptDialog
        installment={recording}
        onClose={() => setRecording(null)}
        onRecorded={recorded.onRecorded}
      />
    </>
  );
}

/**
 * "Cần thu", the first thing the page shows (owner, 29/12/2026): who has to pay now and what, one block per customer, the
 * customer late longest first. Installments already paid, or due later, are in "Tất cả đợt".
 */
export function CollectNow({ canRead }: { canRead: boolean }) {
  const s = useCollectState(canRead);
  if (!canRead)
    return <LoadErrorState inline error={null} kind="no-read" copy={INSTALLMENT_COPY} />;
  const tooBroad = isSearchTooBroad(s.error);
  return (
    <>
      {/* Never a zero before the answer: it would read as nothing to collect */}
      {!s.isPending && !s.error && <CollectStrip s={s} />}
      <CollectToolbar s={s} />
      {tooBroad && (
        <p role="alert" className="text-danger -mt-2 mb-3 text-[0.75rem]">
          {PAYMENT_LABELS.installments.customerSearchTooMany}
        </p>
      )}
      {s.error || s.isPaused ? (
        <LoadErrorState
          inline
          error={s.error}
          kind={s.error ? undefined : "network"}
          copy={INSTALLMENT_COPY}
          onRetry={s.refetch}
        />
      ) : s.isPending ? (
        <PageSkeleton variant="list" />
      ) : (
        <CollectTable s={s} />
      )}
    </>
  );
}
