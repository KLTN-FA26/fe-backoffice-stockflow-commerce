"use client";

import { RotateCw } from "lucide-react";
import { cn } from "cn";

import { WAREHOUSE_FLOOR_LABELS as L } from "@/constants/warehouse-floor";

import { formatClock, formatDate } from "@/lib/format/date";
import { ApiError } from "@/lib/api/error";

import { Alert } from "@/components/shared/Alert";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { useWarehouseFloor } from "../queries";
import { FloorGroups } from "./FloorGroups";
import { useFloorWarehouse } from "./useFloorWarehouse";

function FloorSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <Skeleton className="h-20 rounded-[var(--card-radius)]" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-40 rounded-[var(--card-radius)]" />
        ))}
      </div>
    </div>
  );
}

/**
 * Tổng quan sàn kho (#364): việc của tôi → việc chung của kho → sắp đến → ca của tôi hôm nay, cho một kho. Một kho →
 * ẩn bộ chọn; nhiều kho → cho chọn và nhớ lựa chọn. Mọi mốc "đến hạn / trễ" so với `businessDate` của BE.
 */
export function WarehouseFloor() {
  const { options, warehouseId, setWarehouseId, isLoading } = useFloorWarehouse();
  const query = useWarehouseFloor(warehouseId);
  const floor = query.data;

  if (isLoading) return <FloorSkeleton />;
  if (options.length === 0) {
    return <Alert tone="info">{L.noWarehouse}</Alert>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {options.length > 1 && (
          <Select value={warehouseId ?? undefined} onValueChange={setWarehouseId}>
            <SelectTrigger
              aria-label={L.chooseWarehouse}
              className={cn(FORM_SELECT_CLASS, "w-auto min-w-56 data-[size=default]:h-11")}
            >
              <SelectValue placeholder={L.chooseWarehouse} />
            </SelectTrigger>
            <TitledSelectContent title={L.warehouse}>
              {options.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </TitledSelectContent>
          </Select>
        )}
        {floor && (
          <span className="text-ink-secondary text-sm">
            <span className="text-ink-primary font-semibold">{floor.warehouse.name}</span>
            {" · "}
            {L.businessDate(formatDate(floor.businessDate))}
          </span>
        )}
        <span className="text-ink-tertiary ml-auto flex items-center gap-2 text-xs">
          {floor && L.updatedAt(formatClock(floor.generatedAt))}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={L.refresh}
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RotateCw
              className={`size-3.5 ${query.isFetching ? "animate-spin motion-reduce:animate-none" : ""}`}
              aria-hidden
            />
          </Button>
        </span>
      </div>

      {query.isError && !floor ? (
        <div role="alert">
          <Alert tone="warning">
            {query.error instanceof ApiError ? query.error.message : L.loadError}{" "}
            <Button
              type="button"
              variant="link"
              size="sm"
              className="min-h-11 px-3"
              onClick={() => void query.refetch()}
            >
              {L.retry}
            </Button>
          </Alert>
        </div>
      ) : floor ? (
        <>
          {/* Polling lỗi nhưng còn số cũ: báo để người dùng không tin số đã cũ */}
          {query.isError && <Alert tone="warning">{L.stale}</Alert>}
          <FloorGroups floor={floor} />
        </>
      ) : (
        <FloorSkeleton />
      )}
    </div>
  );
}
