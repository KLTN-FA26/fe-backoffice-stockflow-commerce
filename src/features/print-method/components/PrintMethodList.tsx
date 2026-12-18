"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { Printer } from "lucide-react";

import {
  ADMIN_ROUTES,
  PRINT_METHOD_LABELS as L,
  PRINT_METHOD_PERMISSIONS,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_METHOD_STATUSES,
} from "@/constants";

import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { textIncludes } from "@/lib/text-match";

import { printMethodActions } from "@/features/print-method/lifecycle";
import { usePrintMethods } from "@/features/print-method/queries";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import {
  ColumnFilterButton,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { printMethodColumns } from "./list-columns";
import { StatusDialog } from "./StatusDialog";

import type { PrintMethod } from "@/features/print-method/types";

const STATUS_OPTIONS = PRINT_METHOD_STATUSES.map((value) => ({
  value,
  label: PRINT_METHOD_STATUS_LABELS[value],
}));
const IN_TABLE = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

function PrintMethodListContent() {
  const router = useRouter();
  const actions = printMethodActions(usePermissionChecker());
  const query = usePrintMethods({}, { enabled: actions.read });
  // Lọc trên header cột — khoá URL riêng (F5 / gửi link giữ nguyên); BE trả cả danh sách nên lọc ở FE.
  const [code, setCode] = useQueryState("code", parseAsString.withDefault(""));
  const [name, setName] = useQueryState("name", parseAsString.withDefault(""));
  const [status, setStatus] = useQueryState("status", parseAsStringLiteral(PRINT_METHOD_STATUSES));
  const [toggling, setToggling] = useState<PrintMethod | null>(null);
  const rows = useMemo(
    () =>
      (query.data ?? []).filter(
        (row) =>
          textIncludes(row.code, code) && textIncludes(row.name, name) && (!status || row.status === status),
      ),
    [query.data, code, name, status],
  );
  const filtering = Boolean(code.trim() || name.trim() || status);
  const clear = () => {
    void setCode(null);
    void setName(null);
    void setStatus(null);
  };
  const columns = withHeaderFilters(printMethodColumns(actions.edit ? setToggling : null), {
    code: (
      <ColumnFilterButton
        label={L.colCode}
        placeholder={L.filterCode}
        value={code}
        onChange={(v) => void setCode(v || null)}
      />
    ),
    name: (
      <ColumnFilterButton
        label={L.colName}
        placeholder={L.filterName}
        value={name}
        onChange={(v) => void setName(v || null)}
      />
    ),
    status: (
      <HeaderOptionFilter
        label={L.colStatus}
        value={status}
        options={STATUS_OPTIONS}
        onChange={(value) => void setStatus(value === "ACTIVE" || value === "INACTIVE" ? value : null)}
        searchPlaceholder={L.filterSearch}
        emptyLabel={L.filterEmpty}
      />
    ),
  });

  if (query.isError)
    return <LoadErrorState error={query.error} copy={L.errorCopy} onRetry={() => void query.refetch()} />;
  if (query.isPending && actions.read) return <PageSkeleton variant="list" />;

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.listTitle}</h1>
      <HeaderActions>
        <HeaderCreateButton
          onClick={() => actions.create && router.push(ADMIN_ROUTES.printMethods.create)}
          disabled={!actions.create}
          aria-label={L.createAria}
          tooltip={actions.create ? L.createTooltip : L.createDenied}
        />
      </HeaderActions>
      <DataTable
        data={rows}
        columns={columns}
        rowKey={(row) => row.id}
        onRowClick={(row) => router.push(ADMIN_ROUTES.printMethods.detail(row.id))}
        stickyHeader
        pageSize={20}
        emptyState={
          <EmptyState
            className={IN_TABLE}
            icon={<Printer className="size-8" />}
            title={filtering ? L.noResults : L.emptyTitle}
            description={filtering ? undefined : L.emptyDescription}
            action={
              filtering ? (
                <Button type="button" variant="outline" size="sm" onClick={clear}>
                  {L.clearFilters}
                </Button>
              ) : undefined
            }
          />
        }
      />
      {toggling && <StatusDialog method={toggling} onClose={() => setToggling(null)} />}
    </div>
  );
}

/** Danh sách cách in cho người có `product-print-methods:VIEW_PAGE` (Sale, Quản lý KD, Điều phối, Quản trị). */
export function PrintMethodList() {
  return (
    <PermissionBoundary permissions={[PRINT_METHOD_PERMISSIONS.viewPage]} variant="list">
      <PrintMethodListContent />
    </PermissionBoundary>
  );
}
