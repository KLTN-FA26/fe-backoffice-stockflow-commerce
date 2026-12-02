"use client";

import { Compass, Layers, Move, Printer, Ruler } from "lucide-react";

import { AREA_TYPE_LABELS, LOCATION_STATUS, UI_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format";

import { boxOf } from "@/features/warehouse-map/selectors";

import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";

import { MapDialog } from "../shared/MapDialog";
import { BinLabel } from "./BinLabel";
import { statusText } from "./shape-utils";
import { ShelfLevelsGrid } from "./ShelfLevelsGrid";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Footprint, LayoutArea, LayoutShelf, Zone } from "@/features/warehouse-map/types";

const L = UI_LABELS.warehouseMap;
const P = L.panel;

const sizeText = (f: Footprint) => `${formatNumber(f.width)} × ${formatNumber(f.length)} m`;
const positionText = (f: Footprint) => {
  const b = boxOf(f);
  return `(${formatNumber(b.x)}, ${formatNumber(b.y)}) · ${f.rotation}°`;
};

interface FactItem {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
}

/** Dải thông số trên nền nhạt: mỗi ô icon + nhãn nhỏ + giá trị đậm, ngăn bằng vạch dọc mảnh. */
function Facts({ items }: { items: readonly FactItem[] }) {
  return (
    <dl className="bg-bg-subtle grid grid-cols-2 gap-y-3 rounded-[var(--r-md)] px-1 py-3 lg:grid-cols-4">
      {items.map(({ label, value, icon: Icon }, index) => (
        <div
          key={label}
          className={`flex min-w-0 items-start gap-2.5 px-4 ${index > 0 ? "lg:border-l lg:border-(--table-line)" : ""}`}
        >
          <span className="border-border-default bg-bg-surface text-ink-secondary mt-0.5 grid size-7 shrink-0 place-items-center rounded-[var(--r-sm)] border">
            <Icon className="size-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <dt className="text-ink-tertiary text-[0.6875rem] leading-tight">{label}</dt>
            <dd className="text-ink-primary mt-0.5 truncate text-[0.875rem] font-semibold tabular-nums">
              {value}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

/**
 * Modal chi tiết kệ / khu vực vừa bấm trên bản đồ: mã + trạng thái ở đầu, dải thông số, rồi mặt đứng kệ với tem từng bin
 * (QR + Code 128 — cùng nội dung nhãn in). Trạng thái hiệu lực chỉ hiện khi khác trạng thái gốc. `statusAction` = đổi
 * trạng thái — chỉ có khi được phép (`placeStatusTargets`). `onPrintLabels` = in nhãn các bin của kệ (docs 06 §4.3) —
 * kệ ngừng dùng không có nhãn (BR-17) nên không hiện nút.
 */
export function PlaceDetailDialog({
  place,
  zones,
  statusAction,
  onPrintLabels,
  binHref,
  onClose,
}: {
  place: { kind: "shelf"; shelf: LayoutShelf } | { kind: "area"; area: LayoutArea };
  zones: readonly Zone[];
  statusAction?: ReactNode;
  onPrintLabels?: () => void;
  /** Link chi tiết vị trí theo mã — mã trên tem thành link xanh. */
  binHref?: (code: string) => string;
  onClose: () => void;
}) {
  const item = place.kind === "shelf" ? place.shelf : place.area;
  const facts: FactItem[] =
    place.kind === "shelf"
      ? [
          {
            label: P.zone,
            icon: Layers,
            value: zones.find((zone) => zone.id === place.shelf.zoneId)?.name ?? P.noZone,
          },
          {
            label: P.pickFaces,
            icon: Compass,
            value:
              (["north", "east", "south", "west"] as const)
                .filter((face) => place.shelf.pickFaces[face])
                .map((face) => L.faces[face])
                .join(", ") || P.noPickFace,
          },
          { label: P.size, icon: Ruler, value: sizeText(item.footprint) },
          { label: P.position, icon: Move, value: positionText(item.footprint) },
        ]
      : [
          { label: P.size, icon: Ruler, value: sizeText(item.footprint) },
          { label: P.position, icon: Move, value: positionText(item.footprint) },
        ];
  const canPrint =
    place.kind === "shelf" && onPrintLabels && place.shelf.status !== LOCATION_STATUS.INACTIVE;

  return (
    <MapDialog
      open
      onClose={onClose}
      wide={place.kind === "shelf"}
      eyebrow={place.kind === "shelf" ? P.shelf : AREA_TYPE_LABELS[place.area.type]}
      title={
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-[family-name:var(--font-mono)] text-[1.5rem] leading-none tracking-tight">
            {item.code}
          </span>
          <span className="text-ink-secondary text-[0.9375rem] font-normal">{item.name}</span>
        </span>
      }
      closeLabel={P.close}
      aside={
        <>
          <StatusDot domain="location" status={item.status} />
          {item.effectiveStatus !== item.status && (
            <span className="text-ink-secondary text-xs">
              {P.effectiveAs(statusText(item.effectiveStatus))}
            </span>
          )}
        </>
      }
      actions={
        canPrint && (
          <Button type="button" variant="outline" size="sm" onClick={onPrintLabels}>
            <Printer className="text-dot-info size-3.5" /> {L.print.openShelf}
          </Button>
        )
      }
    >
      <Facts items={facts} />
      {statusAction}
      {place.kind === "shelf" ? (
        <section className="space-y-2">
          <h3 className="text-ink-primary text-[0.8125rem] font-medium">{P.levels}</h3>
          <ShelfLevelsGrid shelf={place.shelf} binHref={binHref} />
        </section>
      ) : place.area.locationCode ? (
        <section className="max-w-[18rem] space-y-2">
          <h3 className="text-ink-primary text-[0.8125rem] font-medium">{P.locationCode}</h3>
          <BinLabel
            code={place.area.locationCode}
            effectiveStatus={place.area.effectiveStatus}
            usable={place.area.usable ?? place.area.effectiveStatus === LOCATION_STATUS.ACTIVE}
            href={binHref?.(place.area.locationCode)}
          />
        </section>
      ) : (
        <p className="text-ink-tertiary text-xs">{P.nonStorage}</p>
      )}
    </MapDialog>
  );
}
