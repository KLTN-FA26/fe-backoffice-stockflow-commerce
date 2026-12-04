"use client";

import { ListChecks, Loader2, PackageCheck } from "lucide-react";

import { PUTAWAY_EXECUTE_LABELS } from "@/constants";
import {
  cartonsToPutAway,
  optionsOf,
  putawayRowState,
} from "@/features/putaway/redelivery-selectors";
import { tripProgress } from "@/features/putaway/trip-selectors";

import { Alert } from "@/components/shared/Alert";
import { DetailSection } from "@/components/shared/DetailSection";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
import { TripPutawayRow } from "./TripPutawayRow";
import { useTripPutaway } from "./useTripPutaway";

import type { ReactNode } from "react";
import type { PutawayTrip } from "@/features/putaway/types";

const L = PUTAWAY_EXECUTE_LABELS;

/**
 * Danh sách LPN cần cất bên dưới sơ đồ kho (WF-05 giao lại, chốt 2026-12-02). Mỗi dòng: ô kệ đích chọn từ dropdown (đổi
 * là BE dời chỗ giữ — sức chứa các dòng khác đọc lại), "Cất hàng" gửi đúng lệnh đặt thùng của chuyến (BE kiểm mọi luật
 * cứng dưới khoá ô kệ). "Cất toàn bộ" chạy LẦN LƯỢT các thùng chưa cất với ô kệ của từng dòng, báo kết quả từng thùng;
 * bấm lại chỉ xử lý thùng còn trên xe. Không đánh dấu "Đã cất" trước khi BE trả lời; tải lại trang đọc lại từ BE.
 */
export function TripPutawayList({
  trip,
  editable,
  onStale,
  actions,
}: {
  trip: PutawayTrip;
  editable: boolean;
  onStale: () => void;
  actions?: ReactNode;
}) {
  const work = useTripPutaway(trip, editable, onStale);
  const { binOptions, errors, summary, progress, running, busy } = work;
  const { placed, total } = tripProgress(trip);
  const remaining = cartonsToPutAway(trip);

  // "Cất toàn bộ" cạnh "Đóng chuyến" trên thanh tiêu đề, cùng cỡ nút hành động
  const putAllButton = editable && (
    <Button
      type="button"
      disabled={busy || remaining.length === 0}
      onClick={() => void work.putAll()}
      className="bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse h-(--action-h) rounded-(--action-radius) px-3 text-[0.8125rem] font-medium"
    >
      {running ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : (
        <PackageCheck className="size-4" aria-hidden />
      )}
      {L.putAll}
    </Button>
  );

  return (
    // Không khung ngoài: danh sách tự có khung (backoffice-erp-ui B14), bỏ hai dòng giải thích cho gọn
    <DetailSection
      bare
      title={L.listTitle}
      icon={ListChecks}
      iconClassName="text-ink-primary"
      actions={
        // Tiến độ + Đóng chuyến + Cất toàn bộ cùng một hàng trên thanh tiêu đề. Nút đóng chuyến mặc định `w-full`
        // (dùng ở cột phụ) — ở đây co theo chữ
        <div className="flex items-center gap-3 [&_button]:w-auto">
          <span
            className="text-ink-primary text-[0.8125rem] font-semibold tabular-nums"
            aria-live="polite"
          >
            {progress ? L.puttingAll(progress.done, progress.total) : L.progress(placed, total)}
          </span>
          {actions}
          {putAllButton}
        </div>
      }
    >
      {binOptions.isError && editable && (
        <Alert tone="warning" className="mb-3">
          {L.loadOptionsFailed}
        </Alert>
      )}
      <ul
        aria-label={L.listTitle}
        className="border-border-default bg-bg-surface divide-y divide-(--table-line) overflow-hidden rounded-(--section-radius) border shadow-(--card-shadow)"
      >
        {trip.cartons.map((carton) => (
          <TripPutawayRow
            key={carton.putawayTaskId}
            carton={carton}
            options={optionsOf(binOptions.data, carton)}
            chosen={work.binOf(carton)}
            state={putawayRowState(carton, {
              processing: work.processing === carton.lpn,
              error: errors[carton.lpn] ?? null,
            })}
            error={errors[carton.lpn] ?? null}
            editable={editable}
            disabled={busy || binOptions.isPending}
            onChoose={(code) => work.choose(carton, code)}
            onPutAway={() =>
              void work.putOne(carton).then(
                (bin) => toast.success(L.placed(carton.lpn, bin)),
                () => undefined,
              )
            }
          />
        ))}
      </ul>
      {summary && (
        <Alert tone={summary.failed > 0 ? "warning" : "info"} className="mt-3">
          {summary.failed > 0 ? L.resultFailed(summary.failed) : L.resultOk(summary.ok)}
        </Alert>
      )}
    </DetailSection>
  );
}
