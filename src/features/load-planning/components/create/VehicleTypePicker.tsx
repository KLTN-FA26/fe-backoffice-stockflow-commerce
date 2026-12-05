"use client";

import { useId, useState } from "react";

import { UI_LABELS, VEHICLE_TYPE_KIND } from "@/constants";
import { formatDecimal, formatNumber } from "@/lib/format";
import { vehicleTypeName } from "@/lib/domain/vehicle-type-name";
import {
  estimateFit,
  GOOD_FILL_PERCENT,
  orderVehicleTypes,
  smallestFittingType,
  vehicleTypeSize,
  vehicleTypeVolumeM3,
} from "@/features/load-planning/lib/vehicle-type-fit";
import { Alert } from "@/components/shared/Alert";
import { MoreToggle } from "@/components/shared/MoreToggle";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import type { FitEstimate, PlanLoad } from "@/features/load-planning/lib/vehicle-type-fit";
import type { VehicleTypeOption } from "@/features/load-planning/plan-types";

const L = UI_LABELS.loadPlan.createForm;
const EMPTY_CODES: ReadonlySet<string> = new Set();

interface VehicleTypePickerProps {
  types: readonly VehicleTypeOption[] | undefined;
  loading: boolean;
  failed: boolean;
  selected: ReadonlySet<string>;
  onToggle: (vehicleTypeId: string) => void;
  /** Tải của các lô đang chọn: loại chở hết trong một xe lên đầu. */
  load?: PlanLoad;
  /** Mã loại xe mà ước tính tải của các đơn đã chọn dùng — hiện "Gợi ý". */
  recommendedCodes?: ReadonlySet<string>;
  /**
   * Phần thu gọn mặc định (nội dung phụ, backoffice-erp-ui mục 15): `containers` = loại container gom sau "Xem thêm";
   * `others: n` = chỉ loại đã chọn + tối đa n loại khác. Loại đã chọn luôn hiện. Vắng = hiện hết.
   */
  collapse?: TypeCollapse;
}

export type TypeCollapse = { kind: "containers" } | { kind: "others"; count: number };

/** Thanh + chữ ước tính một xe hay nhiều xe (xanh khi lấp đầy ≥ 60%, xám nếu thấp hơn, hổ phách khi phải nhiều xe). */
function FitLine({ estimate }: { estimate: FitEstimate }) {
  if (estimate.kind === "many") {
    return (
      <span className="text-warning-ink block pt-1 text-xs font-medium">
        {L.needVehicles(estimate.vehicles)}
      </span>
    );
  }
  const good = estimate.fillPercent >= GOOD_FILL_PERCENT;
  return (
    <span className="block space-y-1 pt-1">
      <span
        role="img"
        aria-label={L.fitFillAria(estimate.fillPercent)}
        className="bg-bg-subtle block h-1.5 w-full overflow-hidden rounded-full"
      >
        <span
          className={`block h-full rounded-full ${good ? "bg-positive" : "bg-ink-tertiary"}`}
          style={{ width: `${Math.min(estimate.fillPercent, 100)}%` }}
        />
      </span>
      <span
        className={`block text-xs font-medium ${good ? "text-positive-ink" : "text-ink-tertiary"}`}
      >
        {L.fitOne(formatNumber(estimate.fillPercent))}
      </span>
    </span>
  );
}

function TypeRow({
  type,
  checked,
  recommended,
  estimate,
  onToggle,
}: {
  type: VehicleTypeOption;
  checked: boolean;
  recommended: boolean;
  estimate: FitEstimate | null;
  onToggle: () => void;
}) {
  const id = `lp-vehicle-type-${type.vehicleTypeId}`;
  const name = vehicleTypeName(type);
  return (
    <li>
      {/* Mã loại xe chỉ ở chú thích khi rê chuột (R3): người đọc thấy tên, không thấy "TRUCK-1T25". Chú thích nằm
          TRÊN thẻ (không dùng `title` gốc của trình duyệt: nó hiện sát con trỏ và che luôn tên loại xe). */}
      <Tooltip>
        <TooltipTrigger asChild>
          <label
            htmlFor={id}
            className="border-border-default bg-bg-surface hover:bg-bg-subtle flex h-full cursor-pointer items-start gap-2 rounded-[var(--r-sm)] border p-2.5 text-[0.8125rem]"
          >
            <Checkbox id={id} aria-label={name} checked={checked} onCheckedChange={onToggle} />
            <span className="min-w-0">
              <span className="text-ink-primary flex flex-wrap items-center gap-1.5 font-medium">
                {name}
                {recommended && <Badge variant="outline">{L.recommended}</Badge>}
              </span>
              <span className="text-ink-tertiary block text-xs">
                {L.typeSpec(
                  vehicleTypeSize(type),
                  formatDecimal(vehicleTypeVolumeM3(type), 1),
                  formatNumber(type.maxPayloadKg),
                )}
              </span>
              {estimate && <FitLine estimate={estimate} />}
            </span>
          </label>
        </TooltipTrigger>
        <TooltipContent side="top" align="start" sideOffset={4} className="z-(--z-tooltip)">
          {type.code}
        </TooltipContent>
      </Tooltip>
    </li>
  );
}

/**
 * Chọn loại xe đang dùng (danh mục loại xe); số xe sẵn có của loại chặn số xe tối đa của kế hoạch (BR-12, ở BE).
 * Loại ước tính tải đã dùng và loại chở hết tải trong một xe lên đầu, nhỏ nhất trước (owner 26/11, UX-Q4) — không đưa
 * cả danh mục xếp theo mã cho tải 95 kg. Tên tiếng Việt, kích thước mét một số lẻ; mã chỉ ở chú thích. `collapse` gom bớt
 * loại ít dùng sau "Xem thêm n loại ▾"; loại đã chọn (kể cả vừa bỏ chọn) vẫn hiện để không biến mất dưới tay người dùng.
 */
export function VehicleTypePicker({
  types,
  loading,
  failed,
  selected,
  onToggle,
  load = { weightKg: 0, volumeMm3: 0 },
  recommendedCodes = EMPTY_CODES,
  collapse,
}: VehicleTypePickerProps) {
  const [expanded, setExpanded] = useState(false);
  // Loại đã từng được chọn: giữ hiện cả khi người dùng bỏ chọn (thẻ không biến mất khi vừa bấm)
  const [pinned, setPinned] = useState<ReadonlySet<string>>(new Set());
  const listId = useId();
  // Điều chỉnh state ngay khi render (react.dev "adjusting state on prop change"): loại vừa được chọn thì ghim
  const unpinned = [...selected].filter((id) => !pinned.has(id));
  if (unpinned.length > 0) setPinned(new Set([...pinned, ...unpinned]));
  if (loading) return <Skeleton className="h-16 w-full" aria-label={L.vehicleTypesTitle} />;
  if (failed) return <Alert tone="danger">{L.vehicleTypesFailed}</Alert>;
  if (!types || types.length === 0)
    return <p className="text-ink-tertiary text-sm">{L.vehicleTypesEmpty}</p>;
  const { fitting, others } = orderVehicleTypes(types, load, recommendedCodes);
  // Chưa có gợi ý theo ước tính tải thì đánh dấu loại nhỏ nhất chở hết trong một xe
  const smallestCode =
    recommendedCodes.size === 0 ? smallestFittingType(types, load)?.code : undefined;
  const keep = (type: VehicleTypeOption) =>
    selected.has(type.vehicleTypeId) || pinned.has(type.vehicleTypeId);
  const hidden = new Set<string>();
  if (!expanded && collapse) {
    const rest = [...fitting, ...others].filter((type) => !keep(type));
    const shownRest =
      collapse.kind === "containers"
        ? rest.filter((type) => type.kind !== VEHICLE_TYPE_KIND.CONTAINER)
        : rest.slice(0, collapse.count);
    const shownIds = new Set(shownRest.map((type) => type.vehicleTypeId));
    for (const type of rest) if (!shownIds.has(type.vehicleTypeId)) hidden.add(type.vehicleTypeId);
  }
  const grid = "grid grid-cols-1 items-stretch gap-2 sm:grid-cols-2 xl:grid-cols-3";
  const rows = (list: readonly VehicleTypeOption[]) =>
    list
      .filter((type) => !hidden.has(type.vehicleTypeId))
      .map((type) => (
        <TypeRow
          key={type.vehicleTypeId}
          type={type}
          checked={selected.has(type.vehicleTypeId)}
          recommended={recommendedCodes.has(type.code) || type.code === smallestCode}
          estimate={estimateFit(type, load)}
          onToggle={() => onToggle(type.vehicleTypeId)}
        />
      ));
  const shownOthers = others.filter((type) => !hidden.has(type.vehicleTypeId));
  return (
    <div className="space-y-3">
      <ul id={listId} className={grid}>
        {rows(fitting)}
      </ul>
      {shownOthers.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-ink-secondary text-xs font-medium">{L.vehicleTypesOthers}</p>
          <ul className={grid}>{rows(others)}</ul>
        </div>
      )}
      {collapse && (hidden.size > 0 || expanded) && (
        <MoreToggle
          label={L.moreTypes(hidden.size)}
          openLabel={L.fewerTypes}
          open={expanded}
          onOpenChange={setExpanded}
          controls={listId}
        />
      )}
    </div>
  );
}
