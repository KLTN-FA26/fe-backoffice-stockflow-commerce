"use client";

import { useState } from "react";
import { ArrowRight, Loader2, X } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { statusLabelVi } from "@/lib/status-map";

import { warehouseMapErrorMessage } from "@/features/warehouse-map/errors";
import { useChangePlaceStatus } from "@/features/warehouse-map/mutations";

import { StatusDot } from "@/components/shared/StatusDot";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { Select, SelectItem, SelectTrigger } from "@/components/shared/combobox-select";

import type { LocationStatus } from "@/features/warehouse-map/types";

const P = UI_LABELS.warehouseMap.panel;

// Một cụm chung viền: trạng thái hiện tại (nút mở danh sách) → trạng thái mới + "Áp dụng" dính liền
const GROUP =
  "border-border-default bg-bg-surface flex h-8 items-stretch overflow-hidden rounded-(--field-radius) border shadow-(--control-shadow)";
const SEGMENT =
  "hover:bg-bg-muted focus-visible:bg-bg-muted flex items-center gap-1.5 px-2.5 text-[0.8125rem] outline-none transition-colors disabled:pointer-events-none disabled:opacity-50";

/**
 * Trạng thái kệ / khu vực + đổi trạng thái (docs 06 §4.1 bước 9). `targets` lấy từ `placeStatusTargets` — rỗng khi
 * thiếu quyền thì component này không được render (dialog chỉ hiện chấm). Không lan xuống bin: bin đọc là không dùng
 * được qua `effectiveStatus` (BR-16). Ra khỏi INACTIVE mà chỗ đã bị chiếm → BE 409 LAYOUT_OVERLAP, hiện tại chỗ.
 */
export function PlaceStatusControl({
  kind,
  id,
  current,
  targets,
}: {
  kind: "shelf" | "area";
  id: string;
  current: LocationStatus;
  targets: readonly LocationStatus[];
}) {
  const change = useChangePlaceStatus();
  const [target, setTarget] = useState<LocationStatus | "">("");
  const [error, setError] = useState<string | null>(null);
  const label = (status: string) => statusLabelVi(status, "location") ?? status;

  return (
    <div className="flex flex-col items-end gap-1">
      <div className={GROUP}>
        <Select
          value={target}
          onValueChange={(value) => setTarget(targets.find((status) => status === value) ?? "")}
        >
          <SelectTrigger
            aria-label={P.changeStatusFrom(label(current))}
            disabled={change.isPending}
            className={`${SEGMENT} h-full rounded-none border-0 bg-transparent py-0 shadow-none`}
          >
            <StatusDot domain="location" status={current} />
            {target && (
              <>
                <ArrowRight className="text-ink-tertiary size-3.5" aria-hidden />
                <StatusDot domain="location" status={target} />
              </>
            )}
          </SelectTrigger>
          <TitledSelectContent title={P.moveTo}>
            {targets.map((status) => (
              <SelectItem key={status} value={status} textValue={label(status)}>
                <StatusDot domain="location" status={status} />
              </SelectItem>
            ))}
          </TitledSelectContent>
        </Select>
        {target && (
          <>
            <button
              type="button"
              aria-label={P.cancelStatus}
              disabled={change.isPending}
              onClick={() => {
                setTarget("");
                setError(null);
              }}
              className={`${SEGMENT} border-border-default text-ink-tertiary hover:text-ink-primary border-l px-2`}
            >
              <X className="size-3.5" aria-hidden />
            </button>
            <button
              type="button"
              disabled={change.isPending}
              onClick={() => {
                setError(null);
                change.mutate(
                  { kind, id, status: target },
                  {
                    onSuccess: () => setTarget(""),
                    onError: (failure) => setError(warehouseMapErrorMessage(failure)),
                  },
                );
              }}
              className="bg-brand text-ink-inverse hover:bg-brand-hover focus-visible:ring-border-strong flex items-center gap-1.5 px-3 text-[0.8125rem] font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset disabled:opacity-60"
            >
              {change.isPending && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
              {P.applyStatus}
            </button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger max-w-72 text-right text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
