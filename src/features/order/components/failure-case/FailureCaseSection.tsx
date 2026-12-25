"use client";

import { PackageX } from "lucide-react";

import { FAILURE_CASE_LABELS, ORDER_PERMISSIONS } from "@/constants";

import { mayHaveDeliveryFailures } from "../../delivery-failure-lifecycle";
import { useOrderDeliveryFailures } from "../../delivery-failure-queries";
import { DeliveryFailureCaseItem } from "../delivery-failure/DeliveryFailureCaseItem";

import { FailureCaseItem } from "./FailureCaseItem";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "../../types";

const S = FAILURE_CASE_LABELS.section;

/**
 * Khối "Ca giao thất bại" trên chi tiết đơn (docs 17 §4.15; `GET /orders/{id}/delivery-failures`, ca cũ nhất trước). Ca mở
 * ngay khi shipment `Delivery Failed` (không chờ hàng về) nên khối hiện khi đơn có shipment giao thất bại / đã hoàn. Ca P7
 * quyết bằng "Ghi quyết định"; ca cũ D58 (`legacy`) chỉ đọc. UI-only — Backend phải re-check (sales-orders:READ).
 */
export function FailureCaseSection({
  order,
  can,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
}) {
  const relevant = mayHaveDeliveryFailures(order) && can(ORDER_PERMISSIONS.read);
  const query = useOrderDeliveryFailures(order.orderId, { enabled: relevant });
  if (!relevant) return null;
  const cases = query.data ?? [];
  return (
    <section
      // Đích của dải "Việc tiếp theo" (`#delivery-failures`)
      id="delivery-failures"
      aria-label={S.title}
      className="border-border-default bg-bg-surface scroll-mt-4 rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)"
    >
      <h2 className="text-ink-primary mb-3 flex items-center gap-1.5 text-sm font-semibold">
        <PackageX className="text-warning size-3.5" aria-hidden="true" /> {S.title}
      </h2>
      {query.isPending ? (
        <p className="text-ink-tertiary text-xs">{S.loading}</p>
      ) : query.isError ? (
        <p role="alert" className="text-danger text-xs">
          {S.failed}
        </p>
      ) : cases.length === 0 ? (
        <p className="text-ink-tertiary text-xs">{S.none}</p>
      ) : (
        <ul className="divide-y divide-[var(--table-line)]">
          {cases.map((failure) =>
            failure.legacy ? (
              <DeliveryFailureCaseItem
                key={failure.caseId}
                failure={failure}
                cases={cases}
                order={order}
                can={can}
              />
            ) : (
              <FailureCaseItem
                key={failure.caseId}
                failure={failure}
                currency={order.currency}
                can={can}
              />
            ),
          )}
        </ul>
      )}
    </section>
  );
}
