"use client";

import { BIN_PACKING_LABELS as L } from "@/constants";
import { formatDecimal, formatNumber } from "@/lib/format";
import { binPackingFits, binSizeMm } from "@/lib/domain/bin-packing";

import { ToneDot } from "@/components/shared/column-helpers";

import { BinViewer } from "./BinViewer";

import type { BinPacking, BinPackingPlaced } from "@/lib/domain/bin-packing";
import type { BinCartonTone, BinViewerCarton } from "./bin-scene";

const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

const TONE: Record<BinPackingPlaced["kind"], BinCartonTone> = {
  STANDING: "standing",
  RESERVED: "reserved",
  INCOMING: "incoming",
};

/** Ô màu chú giải — cùng màu khung 3D (`use-bin-scene-colors`). */
const SWATCH: Record<BinPackingPlaced["kind"], string> = {
  STANDING: "bg-(--scene-carton)",
  RESERVED: "bg-dot-warning/35 border border-dot-warning",
  INCOMING: "bg-dot-info",
};

export function viewerCartons(packing: BinPacking): BinViewerCarton[] {
  return packing.placed.map((p, index) => ({
    id: `${p.lpn}-${index}`,
    // Thùng sắp cất ghi LPN (người cất đang cầm đúng thùng đó); thùng khác ghi SKU, BE không trả SKU → tên loại thùng
    label: p.kind === "INCOMING" ? p.lpn : (p.sku ?? L.kind[p.kind]),
    xMm: p.xMm,
    yMm: p.yMm,
    zMm: p.zMm,
    widthMm: p.widthMm,
    lengthMm: p.lengthMm,
    heightMm: p.heightMm,
    tone: TONE[p.kind],
  }));
}

const metres = (value: number) => formatDecimal(value, 3);

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-ink-tertiary text-xs">{label}</p>
      <div className="text-ink-primary text-[0.8125rem] font-medium">{children}</div>
    </div>
  );
}

/**
 * Nội dung bản xếp thử một ô kệ: kết quả (lọt / không lọt kèm lý do BE), phần trăm thể tích đã dùng, cỡ ô, khung 3D,
 * chú giải và các thùng không xếp được. Chỉ hiển thị — dữ liệu đã parse đi vào qua props.
 */
export function BinPackingBody({ packing }: { packing: BinPacking }) {
  const size = binSizeMm(packing);
  const fits = binPackingFits(packing);
  const kinds = [...new Set(packing.placed.map((p) => p.kind))];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <Fact label={L.verdict}>
          <ToneDot tone={fits ? "positive" : "danger"} label={fits ? L.fits : L.doesNotFit} />
          {packing.refusal && (
            <p className="text-ink-secondary mt-0.5 text-xs font-normal">
              {L.refusal[packing.refusal]}
            </p>
          )}
        </Fact>
        {packing.fillPercent != null && (
          <Fact label={L.fill}>
            <span className={MONO}>{L.fillPercent(formatDecimal(packing.fillPercent, 1))}</span>
          </Fact>
        )}
        {packing.widthM != null && packing.lengthM != null && (
          <Fact label={L.binSize}>
            <span className={MONO}>
              {L.binSizeValue(
                metres(packing.widthM),
                metres(packing.lengthM),
                packing.heightM == null ? null : metres(packing.heightM),
              )}
            </span>
          </Fact>
        )}
        <Fact label={L.cartons}>
          <span className={MONO}>{formatNumber(packing.placed.length)}</span>
        </Fact>
      </div>

      {size ? (
        <BinViewer code={packing.locationCode} bin={size} cartons={viewerCartons(packing)} />
      ) : (
        <p className="text-ink-secondary border-border-default rounded-(--card-radius) border border-dashed px-3 py-6 text-center text-[0.8125rem]">
          {L.undrawable}
        </p>
      )}

      {kinds.length > 0 && (
        <ul
          aria-label={L.legend}
          className="text-ink-secondary flex flex-wrap gap-x-4 gap-y-1 text-xs"
        >
          {kinds.map((kind) => (
            <li key={kind} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={`size-3 rounded-[3px] ${SWATCH[kind]}`} />
              {L.kind[kind]}
            </li>
          ))}
        </ul>
      )}

      {packing.left.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="text-ink-primary text-[0.8125rem] font-semibold">
            {L.leftTitle(packing.left.length)}
          </h3>
          <ul className="border-border-default divide-y divide-(--table-line) rounded-(--card-radius) border">
            {packing.left.map((left) => (
              <li
                key={`${left.lpn}-${left.kind}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[0.8125rem]"
              >
                <span className="min-w-0">
                  <span className={`text-ink-primary ${MONO}`}>
                    {left.kind === "INCOMING" ? left.lpn : (left.sku ?? left.lpn)}
                  </span>
                  <span className="text-ink-tertiary ml-2 text-xs">{L.kind[left.kind]}</span>
                </span>
                <ToneDot
                  tone={left.reason === "NO_SPACE" ? "danger" : "muted"}
                  label={L.leftReason[left.reason]}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
