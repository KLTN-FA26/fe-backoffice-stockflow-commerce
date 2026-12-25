"use client";

import { ADMIN_ROUTES, COST_SHEET_PERMISSIONS } from "@/constants";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock } from "lucide-react";

import { COST_SHEET_LABELS, COST_SHEET_LIMITS } from "@/constants/labels-cost-sheet";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { useCan } from "@/lib/auth/components/Can";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { CELL, StackText } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { StatusTag } from "@/components/shared/StatusTag";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";

import { useExpiringSheets } from "../../queries";
import { COST_SHEET_COPY, MONO } from "../shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ExpiringSheet } from "../../types";

const L = COST_SHEET_LABELS;
const C = L.col;

const COLUMNS: ColumnDef<ExpiringSheet>[] = [
  {
    key: "sku",
    header: C.sku,
    cell: (s) => (
      <StackText
        main={
          <Link
            href={ADMIN_ROUTES.costSheets.detail(s.sheetId)}
            className={`${CELL.code} hover:underline`}
            onClick={(event) => event.stopPropagation()}
          >
            {s.sku}
          </Link>
        }
        sub={s.pricingRequestNumber && <span className={MONO}>{s.pricingRequestNumber}</span>}
      />
    ),
  },
  {
    key: "customer",
    header: C.customer,
    cell: (s) => <CustomerName id={s.customerId} name={s.customerName} className={CELL.name} />,
  },
  {
    key: "validUntil",
    header: C.validUntil,
    sortable: true,
    compare: (a, b) => (a.validUntil < b.validUntil ? -1 : a.validUntil > b.validUntil ? 1 : 0),
    cell: (s) => <span className={CELL.date}>{formatDate(s.validUntil)}</span>,
  },
  {
    key: "daysLeft",
    header: C.daysLeft,
    align: "right",
    cell: (s) => <span className={CELL.name}>{L.days(formatNumber(s.daysLeft))}</span>,
  },
  {
    key: "tags",
    header: C.inUse,
    cell: (s) => (
      <span className="flex flex-wrap gap-1">
        {s.inUse && <StatusTag tone="warning">{L.inUse}</StatusTag>}
        {s.ownBand && <StatusTag>{L.ownBand}</StatusTag>}
      </span>
    ),
  },
];

/** "Sắp hết hạn": the BE's whole list (no paging) for N days, the policy's notice days by default. */
export function ExpiringSheetTable() {
  const router = useRouter();
  const canRead = useCan(COST_SHEET_PERMISSIONS.read);
  const [days, setDays] = useState(String(COST_SHEET_LIMITS.expiringDefaultDays));
  const within = /^\d{1,4}$/.test(days) ? Number(days) : undefined;
  const query = useExpiringSheets(within, canRead);

  if (!canRead) return <LoadErrorState inline error={null} kind="no-read" copy={COST_SHEET_COPY} />;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Label htmlFor="cost-expiring-days" className="text-ink-secondary text-[0.8125rem]">
          {L.expiringWithin}
        </Label>
        <Input
          id="cost-expiring-days"
          inputMode="numeric"
          value={days}
          onChange={(e) => setDays(e.target.value.replace(/\D/g, "").slice(0, 4))}
          className={`${FORM_INPUT_CLASS} w-20 text-right tabular-nums`}
        />
        <span className="text-ink-secondary text-xs">ngày</span>
      </div>
      {query.isError ? (
        <LoadErrorState
          inline
          error={query.error}
          copy={COST_SHEET_COPY}
          onRetry={() => void query.refetch()}
        />
      ) : query.isPending ? (
        <PageSkeleton variant="list" />
      ) : (
        <DataTable
          data={query.data}
          columns={COLUMNS}
          rowKey={(s) => s.sheetId}
          label={L.tabs.expiring}
          onRowClick={(s) => router.push(ADMIN_ROUTES.costSheets.detail(s.sheetId))}
          pageSize={20}
          stickyHeader
          emptyState={
            <EmptyState
              className={IN_TABLE_EMPTY_CLASS}
              icon={<CalendarClock className="size-8" />}
              title={L.expiringEmpty}
            />
          }
        />
      )}
    </div>
  );
}
