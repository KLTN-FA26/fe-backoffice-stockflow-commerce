import { SALES_CONTRACT_STATUSES, SALES_CONTRACT_STATUS_LABELS } from "@/constants";
import { CONTRACT_ESIGN_LABELS as L } from "@/constants/contract-esign";

import { StatTile } from "@/components/shared/StatTile";

import type { contractSummarySchema } from "../../sales-contract-esign-api";
import type { z } from "zod";

/**
 * Thống kê đầu trang hợp đồng. BE `GET /sales-contracts/summary` không nhận tham số nào (không `responsibleToMe`, không lọc
 * trạng thái / tìm kiếm), nên các ô luôn đếm mọi hợp đồng của mọi khách. Số cạnh một danh sách phải cùng phạm vi với nó
 * (HOP-DONG-API-1 §E2, QUYET-DINH B4); không có cách đếm đúng phạm vi thì ghi rõ phạm vi của số: danh sách đang thu hẹp
 * (nhất là "Khách tôi phụ trách", mặc định của Sale) thì dòng chú thích nói số là toàn công ty, không phải của danh sách.
 */
export function ContractListStats({
  summary,
  responsibleToMe,
  narrowed,
}: {
  summary: z.infer<typeof contractSummarySchema>;
  /** Danh sách đang lọc "Khách tôi phụ trách". */
  responsibleToMe: boolean;
  /** Danh sách đang có bộ lọc ngoài phạm vi khách (trạng thái, tìm kiếm, …). */
  narrowed: boolean;
}) {
  const note = responsibleToMe ? L.statsAllCustomers : narrowed ? L.statsUnfiltered : undefined;
  return (
    <section aria-label={L.statsLabel} className="space-y-2">
      {note && <p className="text-ink-secondary text-xs">{note}</p>}
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {SALES_CONTRACT_STATUSES.map(
          (status) =>
            summary.byStatus?.[status] != null && (
              <StatTile
                key={status}
                label={SALES_CONTRACT_STATUS_LABELS[status]}
                value={summary.byStatus[status]}
              />
            ),
        )}
        {(
          [
            ["awaitingCompanySignature", "Chờ công ty ký"],
            ["overdueToSign", L.overdue],
            ["termsReviewPending", "Chờ duyệt điều khoản"],
          ] as const
        ).map(
          ([key, label]) =>
            summary[key] != null && <StatTile key={key} label={label} value={summary[key]} />,
        )}
      </div>
    </section>
  );
}
