"use client";

import Link from "next/link";

import { ADMIN_ROUTES, CARTON_LIST_LABELS as L } from "@/constants";
import { formatDateTime, formatNumber } from "@/lib/format";

import { cartonLocationHref, openTaskHref } from "@/features/inventory/carton-selectors";
import { returnOwnershipBadge } from "@/features/inventory/quarantine-lifecycle";

import { CodeText } from "@/components/shared/CodeText";
import { LifecycleSteps, ProfileFact, ProfileFrame } from "@/components/shared/ObjectPage";

import { openTaskText, sourceText } from "../carton-cells";

import type { CartonDetail } from "@/features/inventory/quarantine-types";

const D = L.detail;
const NONE = D.none;
const S = D.steps;
const LINK = "text-accent-text hover:underline";
const mono = "font-[family-name:var(--font-mono)]";

/** Vòng đời thùng theo `StockPackageStatus` BE: RECEIVING → IN_STOCK → CONSUMED | LOST (kết thúc). */
function lifecycle(status: string) {
  const steps = [S.receiving, S.inStock, status === "LOST" ? S.lost : S.consumed];
  const current = status === "RECEIVING" ? 0 : status === "IN_STOCK" ? 1 : steps.length;
  return { steps, current };
}

/**
 * Khung hồ sơ của thùng (backoffice-erp-ui B11): vòng đời ở đầu khung, 8 thông số hay tra nhất (số lượng, chỗ, lô,
 * thời điểm, nguồn, việc đang làm) — mỗi ô một ý, link thẳng sang nơi xử lý. Ghi chú hàng hoàn ở chân khung.
 */
export function CartonProfile({ carton }: { carton: CartonDetail }) {
  const { steps, current } = lifecycle(carton.status);
  const locationHref = cartonLocationHref(carton.warehouseCode, carton.locationCode);
  const task = carton.openTask;
  const taskHref = task ? openTaskHref(task, carton.warehouseCode) : null;
  const ownership = returnOwnershipBadge(carton);
  const notes = [
    carton.closedAt && `${D.closedAt}: ${formatDateTime(carton.closedAt)}`,
    carton.openedOnReturn && `${D.returnRma}: ${D.openedOnReturn}`,
  ].filter(Boolean);
  const location = `${carton.warehouseCode ?? NONE} · ${carton.locationCode ?? NONE}`;
  return (
    <ProfileFrame
      label={D.profile}
      head={<LifecycleSteps label={D.lifecycle} steps={steps} current={current} />}
      footer={
        (notes.length > 0 || ownership) && (
          <div className="text-ink-secondary flex flex-col gap-1 text-[0.8125rem]">
            {ownership && (
              <span className="flex items-center gap-2">
                {D.returnOwnership}: {ownership}
              </span>
            )}
            {notes.map((note) => (
              <span key={String(note)}>{note}</span>
            ))}
          </div>
        )
      }
    >
      <ProfileFact label={D.onHandOfNominal}>
        <span className="tabular-nums">
          {formatNumber(carton.onHand)} / {formatNumber(carton.nominalQty)} {D.pieces}
        </span>
      </ProfileFact>
      <ProfileFact label={D.reserved}>
        <span className="tabular-nums">{formatNumber(carton.reserved)}</span>
        {carton.heldFor.length > 0 && (
          <span className="text-ink-tertiary font-normal">
            {" "}
            · {L.heldFor(carton.heldFor.length)}
          </span>
        )}
      </ProfileFact>
      <ProfileFact label={D.location} title={location}>
        {locationHref ? (
          <Link href={locationHref} className={`${LINK} ${mono}`}>
            {location}
          </Link>
        ) : (
          <span className={mono}>{location}</span>
        )}
      </ProfileFact>
      <ProfileFact label={D.lot} title={carton.lotNumber ?? undefined}>
        <span className={mono}>{carton.lotNumber ?? NONE}</span>
      </ProfileFact>
      <ProfileFact label={L.column.receivedAt}>
        {carton.receivedAt ? formatDateTime(carton.receivedAt) : NONE}
      </ProfileFact>
      {/* ADR-0011 (BE, issue #305): `countedAt` thay `receivedQty`; trống khi thùng mới dán nhãn */}
      <ProfileFact label={D.countedAt}>
        {carton.countedAt ? formatDateTime(carton.countedAt) : NONE}
      </ProfileFact>
      <ProfileFact label={L.column.source}>
        {carton.goodsReceiptId && carton.goodsReceiptNumber ? (
          <Link href={ADMIN_ROUTES.receipts.detail(carton.goodsReceiptId)} className={LINK}>
            <CodeText>
              {[carton.source && sourceText(carton.source), carton.goodsReceiptNumber]
                .filter(Boolean)
                .join(" · ")}
            </CodeText>
          </Link>
        ) : carton.source ? (
          sourceText(carton.source)
        ) : (
          NONE
        )}
      </ProfileFact>
      <ProfileFact label={D.openTask}>
        {!task ? (
          <span className="text-ink-tertiary font-normal">{NONE}</span>
        ) : taskHref ? (
          <Link href={taskHref} className={LINK}>
            <CodeText>{openTaskText(task)}</CodeText>
          </Link>
        ) : (
          <CodeText>{openTaskText(task)}</CodeText>
        )}
      </ProfileFact>
    </ProfileFrame>
  );
}
