"use client";

import { BIN_PACKING_LABELS as L, BIN_PACKING_LIMITS } from "@/constants";
import { apiErrorMessage } from "@/lib/api/error-message";

import { LayeredDialogContent } from "@/components/shared/LayeredDialogContent";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { BinPackingBody } from "./BinPackingBody";

import type { BinPacking } from "@/lib/domain/bin-packing";

/** Kết quả truy vấn mà hộp thoại cần — `useQuery` của feature trả đúng các trường này. */
export interface BinPackingQueryState {
  data: BinPacking | undefined;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

const FULL_SCREEN = {
  width: "calc(100vw - 2rem)",
  maxWidth: "calc(100vw - 2rem)",
  height: "calc(100dvh - 2rem)",
  gridTemplateRows: "auto minmax(0, 1fr) auto",
} as const;

/**
 * Hộp thoại "Xếp thử ô kệ": cùng một hình ở gợi ý cất hàng và trang chi tiết vị trí (owner 2026-12-04). Feature tự gọi
 * endpoint của mình (`useSuggestionPacking` / `useBinPacking`) rồi đưa kết quả vào đây.
 */
export function BinPackingDialog({
  locationCode,
  query,
  onClose,
}: {
  locationCode: string;
  query: BinPackingQueryState;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <LayeredDialogContent
        className="border-border-default bg-bg-surface gap-0 rounded-[var(--r-xl)] border p-0 shadow-[var(--sh-lg)] ring-0"
        // Gần full màn — đặt bằng style vì `cn` không gộp class (grid / sm:max-w-sm mặc định sẽ đè)
        style={FULL_SCREEN}
      >
        <DialogHeader className="border-border-default border-b px-[18px] py-4">
          <DialogTitle className="text-ink-primary font-[family-name:var(--font-display)] text-[1.05rem] leading-tight font-semibold">
            {L.title(locationCode)}
          </DialogTitle>
          <DialogDescription className="text-ink-secondary text-[0.8125rem] leading-relaxed">
            {L.description}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto">
          <div className="px-[18px] py-4">
            {query.isError ? (
              <div role="alert" className="space-y-2 text-[0.8125rem]">
                <p className="text-ink-primary font-medium">{L.loadError}</p>
                <p className="text-ink-secondary">{apiErrorMessage(query.error)}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void query.refetch()}
                >
                  {L.retry}
                </Button>
              </div>
            ) : query.isPending || !query.data ? (
              <div role="status" aria-label={L.loading} className="space-y-3">
                <Skeleton className="h-10 w-2/3" />
                <Skeleton className="w-full" style={{ height: BIN_PACKING_LIMITS.viewerHeight }} />
              </div>
            ) : (
              <BinPackingBody packing={query.data} />
            )}
          </div>
        </div>
        <DialogFooter className="border-border-default bg-bg-subtle mx-0 mb-0 rounded-b-[var(--r-xl)] border-t px-[18px] py-[14px]">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {L.close}
          </Button>
        </DialogFooter>
      </LayeredDialogContent>
    </Dialog>
  );
}
