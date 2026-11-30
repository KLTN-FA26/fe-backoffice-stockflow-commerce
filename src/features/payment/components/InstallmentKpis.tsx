"use client";

import { CalendarClock, CalendarDays, CalendarX2 } from "lucide-react";

import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { addDays } from "@/lib/date-range";
import { StatCell, StatStrip } from "@/components/shared/StatStrip";

import { todayInVietnam } from "../input-schemas";
import { useInstallments } from "../queries";

import type { ListInstallmentParams } from "../api";

const K = PAYMENT_LABELS.installments.kpis;
const EMPTY = "—";

/** Phạm vi khách của danh sách đợt (`useInstallmentListState().kpiScope`) — ô số đếm và link của nó theo đúng phạm vi đó. */
export interface InstallmentKpiScope {
  /** Đã biết phạm vi (URL hoặc mặc định của hồ sơ công việc). */
  ready: boolean;
  /** Danh sách đang lọc "Khách của tôi". */
  responsibleToMe: boolean;
  /** Phạm vi lệch mặc định của hồ sơ (URL ghi rõ `responsibleToMe`) — link của ô phải mang theo, kẻo về mặc định. */
  explicit: boolean;
}

/**
 * Ba con số đầu trang đợt thanh toán (bo-22): đến hạn hôm nay, đến hạn trong 7 ngày (hôm nay tới hết ngày thứ 7), quá
 * hạn — đều là đợt đã đến mốc còn nợ (`owing=true`). Mỗi số là `totalElements` của một trang 1 dòng của chính
 * `GET /installments` (BE `dueBefore` là "trước ngày", loại trừ; `overdue=false` = chưa quá hạn, tức hạn ≥ hôm nay),
 * nên không phải tải mọi trang. Bấm một ô → danh sách lọc đúng các đợt đó.
 *
 * Số đếm cùng phạm vi khách với danh sách bên dưới (HOP-DONG-API-1 §E2, QUYET-DINH B4): danh sách đang "Khách của tôi" thì
 * mỗi lần đếm cũng gửi `responsibleToMe=true` — không thì Sale thấy 3 dòng quá hạn mà ô ghi "Quá hạn 4" (của mọi khách).
 * Chưa biết phạm vi (hồ sơ công việc đang tải) thì chưa đếm, như danh sách.
 */
export function useInstallmentKpis(
  canRead: boolean,
  scope: InstallmentKpiScope,
  today: string = todayInVietnam(),
) {
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);
  const options = { enabled: canRead && scope.ready };
  const mine = { responsibleToMe: scope.responsibleToMe || undefined };
  const dueToday = useInstallments(
    countOf({ overdue: false, dueBefore: tomorrow, ...mine }),
    options,
  );
  const dueWeek = useInstallments(
    countOf({ overdue: false, dueBefore: weekEnd, ...mine }),
    options,
  );
  const overdue = useInstallments(countOf({ overdue: true, ...mine }), options);
  return {
    dueToday: { query: dueToday, dueBefore: tomorrow },
    dueWeek: { query: dueWeek, dueBefore: weekEnd },
    overdue: { query: overdue },
  };
}

/** Một trang 1 dòng của đợt đã đến mốc còn nợ — chỉ đọc `totalElements`. */
function countOf(params: ListInstallmentParams): ListInstallmentParams {
  return { page: 0, size: 1, owing: true, ...params };
}

/**
 * Link của một ô: đúng các đợt nó đếm. "Khách của tôi" đi theo khi đang bật (như ô "Việc của bạn") hoặc khi lệch mặc định
 * của hồ sơ — mở link không được rơi về mặc định khác với phạm vi đã đếm.
 */
function owingLink(params: Record<string, string>, scope: InstallmentKpiScope): string {
  const mine: Record<string, string> =
    scope.responsibleToMe || scope.explicit
      ? { responsibleToMe: String(scope.responsibleToMe) }
      : {};
  return `${PAYMENT_ROUTES.installments.list}?${new URLSearchParams({ owing: "true", ...params, ...mine })}`;
}

export function InstallmentKpis({
  canRead,
  scope,
}: {
  canRead: boolean;
  scope: InstallmentKpiScope;
}) {
  const kpis = useInstallmentKpis(canRead, scope);
  if (!canRead) return null;
  const value = (query: { data?: { totalElements: number } }) =>
    query.data ? query.data.totalElements : EMPTY;
  const title = (query: { isError: boolean }) => (query.isError ? K.unavailable : undefined);
  return (
    <section aria-label={K.label} className="mb-3">
      <StatStrip columns="grid-cols-3">
        <StatCell
          label={K.dueToday}
          icon={CalendarClock}
          tone="warning"
          value={value(kpis.dueToday.query)}
          title={title(kpis.dueToday.query)}
          href={owingLink({ overdue: "false", dueBefore: kpis.dueToday.dueBefore }, scope)}
        />
        <StatCell
          label={K.dueWeek}
          icon={CalendarDays}
          tone="info"
          value={value(kpis.dueWeek.query)}
          title={title(kpis.dueWeek.query)}
          href={owingLink({ overdue: "false", dueBefore: kpis.dueWeek.dueBefore }, scope)}
        />
        <StatCell
          label={K.overdue}
          icon={CalendarX2}
          tone="danger"
          value={value(kpis.overdue.query)}
          title={title(kpis.overdue.query)}
          href={owingLink({ overdue: "true" }, scope)}
        />
      </StatStrip>
    </section>
  );
}
