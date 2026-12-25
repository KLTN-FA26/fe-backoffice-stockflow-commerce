"use client";

import { PackageMinus } from "lucide-react";

import { ORDER_PERMISSIONS, SHORTFALL_LABELS } from "@/constants";

import { mayHaveShortfallCards, orderStillDelivers } from "../../shortfall-card-lifecycle";
import { useOrderShortfallCards } from "../../shortfall-card-queries";

import { ShortfallCardItem } from "./ShortfallCardItem";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "../../types";

const S = SHORTFALL_LABELS.section;

/**
 * Khối "Thẻ giao thiếu" trên chi tiết đơn (docs 17 §4.16; `GET /orders/{id}/shortfall-cards`): mỗi shipment `Delivered
 * with Exceptions` có thùng thiếu do bên bán một thẻ (GT-28). Không có thẻ → không vẽ khối. UI-only — BE re-check.
 */
export function ShortfallCardSection({
  order,
  can,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
}) {
  const relevant = mayHaveShortfallCards(order) && can(ORDER_PERMISSIONS.read);
  const query = useOrderShortfallCards(order.orderId, { enabled: relevant });
  if (!relevant || (query.isSuccess && query.data.length === 0)) return null;
  return (
    <section
      // Đích của dải "Việc tiếp theo" (`#shortfall-cards`)
      id="shortfall-cards"
      aria-label={S.title}
      className="border-border-default bg-bg-surface scroll-mt-4 rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)"
    >
      <h2 className="text-ink-primary mb-3 flex items-center gap-1.5 text-sm font-semibold">
        <PackageMinus className="text-warning size-3.5" aria-hidden="true" /> {S.title}
      </h2>
      {query.isPending ? (
        <p className="text-ink-tertiary text-xs">{S.loading}</p>
      ) : query.isError ? (
        <p role="alert" className="text-danger text-xs">
          {S.failed}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--table-line)]">
          {query.data.map((card) => (
            <ShortfallCardItem
              key={card.cardId}
              card={card}
              stillDelivers={orderStillDelivers(order)}
              can={can}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
