"use client";

import { useState } from "react";
import { Loader2, Play } from "lucide-react";

import { PUTAWAY_TRIP_LABELS } from "@/constants";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";
import { tripErrorMessage } from "@/features/putaway/trip-errors";
import { useDepartTrip, useLoadTripCarton } from "@/features/putaway/trip-mutations";
import { tripLoadInputSchema } from "@/features/putaway/trip-schemas";

import { ScanInput } from "@/components/backoffice/ScanInput";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
import { tripCallbacks } from "./useTripAction";

import type { ScanFeedback } from "@/components/backoffice/ScanInput";
import type { PutawayTrip } from "@/features/putaway/types";

const L = PUTAWAY_TRIP_LABELS.load;

/**
 * Khung quét xếp thùng lên xe (LOADING, docs 05 §4.5 bước 11) — cột phải, gọn: ô quét dùng chung `ScanInput` (luôn focus,
 * Enter gửi, Esc xoá, viền + dòng báo xanh/đỏ sau mỗi lần quét), "Bắt đầu đi cất" ngay dưới. Nút đi khoá khi xe rỗng
 * (§5: cần ≥ 1 thùng).
 */
export function TripLoadCard({
  trip,
  departBlocked,
  onStale,
}: {
  trip: PutawayTrip;
  departBlocked: boolean;
  onStale: () => void;
}) {
  const load = useLoadTripCarton();
  const depart = useDepartTrip();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const report = (tone: ScanFeedback["tone"], message: string) =>
    setFeedback((prev) => ({ tone, message, seq: (prev?.seq ?? 0) + 1 }));

  const onScan = (code: string) => {
    const parsed = tripLoadInputSchema.safeParse({ lpn: code });
    if (!parsed.success) return report("danger", parsed.error.issues[0]?.message ?? "");
    const { lpn } = parsed.data;
    load.mutate(
      { tripId: trip.id, lpn, idempotencyKey: attempt.keyFor({ tripId: trip.id, lpn }) },
      {
        onSuccess: () => {
          attempt.reset();
          report("positive", L.loaded(lpn));
        },
        onError: (error) => {
          attempt.reset();
          const result = tripErrorMessage(error);
          report("danger", result.message);
          if (result.stale) {
            toast.error(result.message);
            onStale();
          }
        },
      },
    );
  };

  return (
    <section
      aria-label={L.title}
      className="border-border-default bg-bg-surface space-y-3 rounded-(--section-radius) border p-4 shadow-(--card-shadow)"
    >
      <ScanInput
        id="trip-load-lpn"
        label={L.field}
        placeholder={L.placeholder}
        onScan={onScan}
        pending={load.isPending}
        feedback={feedback}
        reserveMessageLine={false}
      />
      {/* Số thùng tự hiện ở đây (không qua `hint` của ScanInput — chữ đó nhạt), đủ đậm để liếc là thấy */}
      <p className="text-ink-primary -mt-1.5 text-[0.8125rem] font-semibold tabular-nums">
        {L.onCart(trip.cartons.length)}
      </p>
      <Button
        type="button"
        disabled={departBlocked || depart.isPending}
        onClick={() => depart.mutate({ tripId: trip.id }, tripCallbacks(onStale))}
        className="bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse disabled:border-border-default disabled:bg-bg-muted disabled:text-ink-tertiary h-10 w-full rounded-[var(--r-md)] border border-transparent text-sm font-medium disabled:opacity-100"
      >
        {depart.isPending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Play className="size-4" />
        )}
        {L.depart}
      </Button>
      {/* Xe rỗng → nói lý do nút khoá; còn lại không thêm chữ */}
      {departBlocked && <p className="text-ink-tertiary text-xs">{L.emptyCart}</p>}
    </section>
  );
}
