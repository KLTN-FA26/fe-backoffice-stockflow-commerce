"use client";

import { Truck } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { classifyLoadError } from "@/lib/api/load-error";

import { Alert } from "@/components/shared/Alert";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { Button } from "@/components/ui/button";

import { PAGE_SIZE_OPTIONS } from "./constants";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { Vehicle } from "@/features/vehicle/types";
import type { VehicleListState } from "./useVehicleListState";

const E = UI_LABELS.emptyList;
const L = UI_LABELS.vehicle;
const LE = UI_LABELS.loadError;
/** Empty trong thân bảng: bỏ khung để không lồng khung (backoffice-erp-ui A7). */
const IN_TABLE = "rounded-none border-0 bg-transparent whitespace-normal";

function LoadFailed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const kind = classifyLoadError(error);
  const description =
    kind === "network"
      ? LE.networkDescription
      : kind === "invalid-data"
        ? LE.invalidDataDescription
        : kind === "forbidden"
          ? L.forbiddenDescription
          : LE.serverDescription;
  return (
    <EmptyState
      icon={<Truck className="size-8" />}
      title={L.loadFailedTitle}
      description={description}
      action={
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          {UI_LABELS.common.retry}
        </Button>
      }
    />
  );
}

/** Thông báo rỗng nằm trong thân bảng — "chưa có xe" khác "lọc không ra" (api-conventions §8). */
function Empty({ s }: { s: VehicleListState }) {
  if (s.emptyState === "no-data") {
    return (
      <EmptyState
        className={IN_TABLE}
        icon={<Truck className="size-8" />}
        title={L.empty.noDataTitle}
        description={L.empty.noDataDescription}
      />
    );
  }
  const invalidPage = s.emptyState === "invalid-page";
  return (
    <EmptyState
      className={IN_TABLE}
      icon={<Truck className="size-8" />}
      title={invalidPage ? E.invalidPageTitle : E.noResultsTitle}
      description={invalidPage ? E.invalidPageDescription : L.empty.noResultsDescription}
      action={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => (invalidPage ? s.setPage(1) : s.clearFilters())}
        >
          {invalidPage ? E.firstPage : E.clearFilters}
        </Button>
      }
    />
  );
}

/** Vùng bảng xe: tải lần đầu, lỗi tải, bảng (giữ header khi rỗng để còn bỏ lọc ở cột). */
export function VehicleListBody({
  s,
  columns,
}: {
  s: VehicleListState;
  columns: ColumnDef<Vehicle>[];
}) {
  const { query } = s;
  if (!s.canRead) return <EmptyState title={L.noReadTitle} description={L.noReadDescription} />;
  if (query.isError && !query.data) {
    return <LoadFailed error={query.error} onRetry={() => void query.refetch()} />;
  }
  const page = s.page;
  if (query.isPending || !page) return <PageSkeleton variant="list" />;
  return (
    <>
      {query.isError && (
        <Alert tone="warning" className="mb-3">
          {L.refetchFailed}{" "}
          <Button
            variant="link"
            size="sm"
            onClick={() => void query.refetch()}
            className="h-auto p-0"
          >
            {UI_LABELS.common.retry}
          </Button>
        </Alert>
      )}
      <RefetchBar active={query.isFetching} label={L.refetching} />
      <DataTable
        columns={columns}
        data={page.items}
        rowKey={(row) => row.vehicleId}
        caption={`${UI_LABELS.common.showing} ${page.items.length} / ${page.totalElements} ${L.listCaption}`}
        stickyHeader
        emptyState={s.emptyState === "none" ? undefined : <Empty s={s} />}
        pageSize={s.config.pageSize}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        serverPagination={{
          page: page.page,
          size: page.size,
          totalElements: page.totalElements,
          totalPages: page.totalPages,
          hasNext: page.hasNext,
          hasPrevious: page.hasPrevious,
          onPageChange: (p) => s.setPage(p + 1),
          onPageSizeChange: s.changePageSize,
        }}
      />
    </>
  );
}
