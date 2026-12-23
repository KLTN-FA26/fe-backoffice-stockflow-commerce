"use client";

import Link from "next/link";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { ADMIN_ROUTES } from "@/constants";
import {
  PLATE_RETIRED_KIND_LABELS,
  PLATE_SET_CAUSE_LABELS,
} from "@/constants/labels-quote-costing";
import { formatDate, formatDateTime, formatNumber, formatVND } from "@/lib/format";
import { usePrintMethodNames } from "@/lib/references/print-method-names";

import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";

import { holderLabelOf } from "../../selectors";
import { PlateFeeTag } from "../PlateSetTags";

import type { PlateSet } from "../../types";

const F = PLATE_SET_LABELS.detail;
const DASH = "—";
const LINK = "text-accent-text font-medium hover:underline";

const day = (value: string | null | undefined) => (value ? formatDate(value) : DASH);

/** Dữ kiện của bộ: chi phí (có thể chưa có giá), giá một bản, nơi giữ, hạn giữ, tiền khuôn, ngưng dùng. */
export function PlateSetFacts({ set }: { set: PlateSet }) {
  const methods = usePrintMethodNames();
  return (
    <DetailPanel title={F.facts}>
      <FactGrid>
        <Fact label={F.method}>{methods.nameOf(set.methodCode)}</Fact>
        <Fact label={F.plateCount}>{set.plateCount}</Fact>
        <Fact label={F.cost} mono>
          {set.cost == null ? F.noCost : formatVND(set.cost)}
        </Fact>
        {set.unitPrice != null && (
          <Fact label={F.unitPrice} mono>
            {formatVND(set.unitPrice)}
          </Fact>
        )}
        <Fact label={F.cause}>{PLATE_SET_CAUSE_LABELS[set.cause]}</Fact>
        <Fact label={F.holder}>{holderLabelOf(set) ?? F.noHolder}</Fact>
        <Fact label={F.madeOn}>{day(set.madeOn)}</Fact>
        <Fact label={F.lastUsedOn}>{day(set.lastUsedOn)}</Fact>
        <Fact label={F.unitsPrinted} mono>
          {F.units(formatNumber(set.unitsPrinted))}
        </Fact>
        <Fact label={F.keepUntil}>{day(set.keepUntil)}</Fact>
        {set.extendedUntil && <Fact label={F.extendedUntil}>{day(set.extendedUntil)}</Fact>}
        {set.extendedUnits != null && (
          <Fact label={F.extendedUnits} mono>
            {F.units(formatNumber(set.extendedUnits))}
          </Fact>
        )}
        <Fact label={F.fee}>
          <PlateFeeTag state={set.feeState} />
        </Fact>
        {(set.borneForOrderId || set.borneForQuoteId) && (
          <Fact label={F.borneFor}>{set.borneForOrderId ? F.borneOrder : F.borneQuote}</Fact>
        )}
        {set.enteredAt && (
          <Fact label={F.enteredBy}>
            {set.enteredByName ?? DASH}
            <span className="text-ink-tertiary block font-normal">
              {formatDateTime(set.enteredAt)}
            </span>
          </Fact>
        )}
        {set.retired && (
          <Fact label={F.retired}>
            {PLATE_RETIRED_KIND_LABELS[set.retired.kind]}
            {set.retired.at && (
              <span className="text-ink-tertiary block font-normal">
                {formatDateTime(set.retired.at)}
              </span>
            )}
          </Fact>
        )}
        {set.retired?.reason && (
          <Fact label={F.retiredReason} wide>
            {set.retired.reason}
          </Fact>
        )}
        {set.note && (
          <Fact label={F.note} wide>
            {set.note}
          </Fact>
        )}
      </FactGrid>
    </DetailPanel>
  );
}

/** Bộ liên quan: bộ gốc (bộ làm một phần), bộ được làm lại từ, các bộ làm một phần đứng trên bộ này. */
export function PlateSetLinks({ set }: { set: PlateSet }) {
  const partials = set.partialSetIds ?? [];
  if (!set.baseSetId && !set.basedOnSetId && partials.length === 0) return null;
  return (
    <DetailPanel title={F.links}>
      <FactGrid columns={3}>
        {set.baseSetId && (
          <Fact label={set.base?.missing ? F.baseMissing : F.base}>
            <Link href={ADMIN_ROUTES.plateSets.detail(set.baseSetId)} className={LINK}>
              {F.open}
            </Link>
          </Fact>
        )}
        {set.basedOnSetId && (
          <Fact label={F.basedOn}>
            <Link href={ADMIN_ROUTES.plateSets.detail(set.basedOnSetId)} className={LINK}>
              {F.open}
            </Link>
          </Fact>
        )}
        {partials.length > 0 && (
          <Fact label={F.partials}>
            <span className="flex flex-wrap gap-3">
              {partials.map((id, index) => (
                <Link key={id} href={ADMIN_ROUTES.plateSets.detail(id)} className={LINK}>
                  {`${F.open} ${index + 1}`}
                </Link>
              ))}
            </span>
          </Fact>
        )}
      </FactGrid>
    </DetailPanel>
  );
}
