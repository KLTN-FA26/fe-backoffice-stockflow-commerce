"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Route } from "lucide-react";

import {
  PUTAWAY_TRIP_LABELS,
  PUTAWAY_TRIP_PERMISSIONS,
  PUTAWAY_TRIP_STATUS,
  WORKSPACE_PATHS,
} from "@/constants";
import { useCan } from "@/lib/auth";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";
import { useWorkspaceHref, useWorkspaceWarehouse } from "@/lib/workspace";
import { useLoadTripCarton, useOpenTrip } from "@/features/putaway/trip-mutations";
import { useCurrentTrip } from "@/features/putaway/trip-queries";
import { tripErrorMessage } from "@/features/putaway/trip-errors";

import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { toast } from "@/components/shared/Toast";

const L = PUTAWAY_TRIP_LABELS;
const BUTTON_CLASS = `border-border-default bg-bg-surface text-ink-primary hover:bg-bg-muted inline-flex items-center border font-medium disabled:opacity-50 ${TOOLBAR_ACTION_CLASS}`;

/**
 * Nút chuyến của danh sách Cất hàng (docs 05 §4.5). Không chọn thùng: có chuyến → vào chuyến; chưa có → mở chuyến
 * (LOADING) ở kho của tab rồi vào luôn. Có chọn thùng (`lpns`): mở chuyến nếu chưa có (hoặc dùng chuyến đang xếp ở kho
 * này) rồi xếp lần lượt từng thùng lên xe — BE không có API xếp nhiều thùng. Chỉ có quyền xem mà chưa có chuyến → ẩn.
 */
export function TripOpenButton({ lpns = [] }: { lpns?: readonly string[] }) {
  const current = useCurrentTrip();
  const canOpen = useCan(PUTAWAY_TRIP_PERMISSIONS.update);
  const warehouseId = useWorkspaceWarehouse().id;
  const open = useOpenTrip();
  const load = useLoadTripCarton();
  const [attempt] = useState(() => createIdempotencyAttempt());
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const href = useWorkspaceHref();
  const trip = current.data;
  const loadingHere =
    trip?.status === PUTAWAY_TRIP_STATUS.LOADING && trip.warehouseId === warehouseId;

  // Chuyến đang đi / ở kho khác, hoặc không chọn thùng mà đã có chuyến → chỉ vào "Chuyến của tôi" (trang đó dẫn đúng kho)
  if (trip && (!loadingHere || lpns.length === 0 || !canOpen))
    return (
      <Link
        href={href(WORKSPACE_PATHS.myTrip)}
        className={BUTTON_CLASS}
        title={L.openActiveHint}
        aria-label={`${L.openActive}. ${L.openActiveHint}`}
      >
        {/* Chấm xanh = đang có chuyến mở; muốn tạo chuyến mới phải đóng chuyến này (BR-15) */}
        <span className="bg-dot-info size-2 rounded-full" aria-hidden />
        {L.openActive}
      </Link>
    );
  if (!canOpen) return null;

  const run = async () => {
    setBusy(true);
    try {
      const target =
        trip ??
        (await open.mutateAsync({ warehouseId, idempotencyKey: attempt.keyFor({ warehouseId }) }));
      attempt.reset();
      let failed = 0;
      for (const lpn of lpns) {
        // Tuần tự: song song dễ đụng khoá chuyến ở BE; một thùng lỗi (đã lên xe khác…) không chặn các thùng còn lại
        await load.mutateAsync({ tripId: target.id, lpn }).catch(() => failed++);
      }
      if (failed > 0) toast.error(L.loadPartial(failed, lpns.length));
      router.push(href(WORKSPACE_PATHS.trip(target.id)));
    } catch (error: unknown) {
      attempt.reset();
      toast.error(tripErrorMessage(error).message);
      void current.refetch();
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={current.isPending || busy}
      className={BUTTON_CLASS}
      onClick={() => void run()}
    >
      {busy ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <Route className="text-dot-info size-3.5" />
      )}
      {lpns.length > 0 ? L.openWith(lpns.length) : L.openAction}
    </button>
  );
}
