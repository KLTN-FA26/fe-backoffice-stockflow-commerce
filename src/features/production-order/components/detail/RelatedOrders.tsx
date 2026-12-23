"use client";

import Link from "next/link";

import { ADMIN_ROUTES, PRODUCTION_LABELS } from "@/constants";

import { CELL } from "@/components/shared/column-helpers";
import { ProfileFact } from "@/components/shared/ObjectPage";

import { ProductionStatusDot } from "../parts";

import type { ProductionOrder } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.kind;

const OrderLink = ({ id, code }: { id: string; code: string }) => (
  <Link
    href={ADMIN_ROUTES.productionOrders.detail(id)}
    className={`${CELL.code} text-accent-text hover:underline`}
  >
    {code}
  </Link>
);

/** Đơn gốc của đơn bù và các đơn bù của đơn gốc (docs 17 §4.13); không có thì không hiện gì. */
export function RelatedOrders({ order }: { order: ProductionOrder }) {
  const { replacesProductionOrderId: originalId, replacesProductionOrderCode: originalCode } =
    order;
  const replacements = order.replacements ?? [];
  return (
    <>
      {originalId && originalCode && (
        <ProfileFact label={L.replaces}>
          <OrderLink id={originalId} code={originalCode} />
        </ProfileFact>
      )}
      {replacements.length > 0 && (
        <ProfileFact label={L.replacements}>
          <span className="flex flex-col gap-1">
            {replacements.map((item) => (
              <span key={item.id} className="flex flex-wrap items-center gap-x-2">
                <OrderLink id={item.id} code={item.code} />
                <ProductionStatusDot status={item.status} />
              </span>
            ))}
          </span>
        </ProfileFact>
      )}
    </>
  );
}
