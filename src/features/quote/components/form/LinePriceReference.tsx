"use client";

import { AlertTriangle, CheckCircle2, CircleDashed, CircleHelp, RotateCw } from "lucide-react";

import { PRICE_CHECK_LABELS as L } from "@/constants/labels-pricing-settings";

import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";
import { cn } from "@/lib/utils";

import { StatusTag } from "@/components/shared/StatusTag";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { useLinePriceCheck } from "./useLinePriceCheck";

import type { LucideIcon } from "lucide-react";
import type { PriceCheckLine } from "../../line-price-check-schemas";

/**
 * Màu + icon của chip theo kết luận BE (14 BR-10): xanh đạt, cam cần Quản lý kinh doanh duyệt, xám chưa có giá. Chữ kèm
 * icon (WCAG 1.4.1 — không chỉ màu).
 */
const LOOK: Record<
  PriceCheckLine["verdict"],
  { tone: "positive" | "warning" | "neutral"; icon: LucideIcon }
> = {
  WITHIN: { tone: "positive", icon: CheckCircle2 },
  BELOW_FLOOR: { tone: "warning", icon: AlertTriangle },
  NO_REFERENCE: { tone: "warning", icon: CircleHelp },
  NOT_PRICED: { tone: "neutral", icon: CircleDashed },
};

interface PriceReferenceFactsProps {
  line: PriceCheckLine;
  thresholdPercent: number;
}

/**
 * Chi tiết kiểm giá của một dòng, trong tooltip của chip: kết luận đầy đủ, nguồn giá tham chiếu, giá tham chiếu, giá sàn,
 * chiết khấu và ngưỡng duyệt. Nguyên văn số BE trả, không tính lại.
 */
export function PriceReferenceFacts({ line, thresholdPercent }: PriceReferenceFactsProps) {
  const price = (value: number | null) => (value === null ? "—" : formatMoney(value, "VND"));
  const pair = (unit: number | null, carton: number | null) =>
    `${price(unit)}/${L.unit} · ${price(carton)}/${L.carton}`;
  return (
    <div className="space-y-1.5 text-left text-xs">
      <p className="font-medium">{L.verdicts[line.verdict]}</p>
      {line.referenceSource && <p className="opacity-80">{L.sources[line.referenceSource]}</p>}
      <dl className="grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 whitespace-nowrap tabular-nums">
        <dt className="opacity-80">{L.reference}</dt>
        <dd className="text-right">{pair(line.referenceUnitPrice, line.referenceCartonPrice)}</dd>
        <dt className="opacity-80">{L.floor}</dt>
        <dd className="text-right font-medium">
          {pair(line.floorUnitPrice, line.floorCartonPrice)}
        </dd>
        <dt className="opacity-80">{L.discount}</dt>
        <dd className="text-right">
          {line.discountPercent === null ? "—" : formatRatePercent(line.discountPercent)}
        </dd>
        <dt className="opacity-80">{L.threshold}</dt>
        <dd className="text-right">{formatRatePercent(thresholdPercent)}</dd>
      </dl>
      {!line.cartonPriceDivisible && <p className="font-medium">{L.indivisible}</p>}
    </div>
  );
}

/**
 * Ô "Kiểm giá" của dòng (chủ dự án 06/12/2026): MỘT chip ngắn theo kết luận BE; giá tham chiếu, giá sàn, chiết khấu, ngưỡng
 * ở tooltip (rê chuột hoặc Tab tới chip). Giá thùng không chia hết cho số cái thì chip đỏ "Giá lẻ" — cùng một kết quả BE.
 */
export function PriceCheckChip({ line, thresholdPercent }: PriceReferenceFactsProps) {
  const look = LOOK[line.verdict];
  const Icon = line.cartonPriceDivisible ? look.icon : AlertTriangle;
  const tone = line.cartonPriceDivisible ? look.tone : "danger";
  const text = line.cartonPriceDivisible ? L.chips[line.verdict] : L.indivisibleChip;
  // The chip's name carries the full verdict and the reference's source, so a screen reader needs no tooltip.
  const name = [
    `${text}: ${L.verdicts[line.verdict]}`,
    line.referenceSource ? L.sources[line.referenceSource] : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={name}
            className="focus-visible:ring-border-strong inline-flex max-w-full cursor-default rounded-(--r-sm) outline-none focus-visible:ring-2"
          >
            <StatusTag tone={tone} className="text-xs">
              <Icon className="size-3" aria-hidden="true" />
              {text}
            </StatusTag>
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="block max-w-sm px-3 py-2">
          <PriceReferenceFacts line={line} thresholdPercent={thresholdPercent} />
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

interface LinePriceReferenceProps {
  customerId: string;
  sku: string;
  cartons: string;
  cartonPrice: string;
}

export function LinePriceReference({
  customerId,
  sku,
  cartons,
  cartonPrice,
}: LinePriceReferenceProps) {
  const query = useLinePriceCheck(customerId, sku, cartons, cartonPrice);
  if (!query.ready) return <span className="text-ink-tertiary text-sm">—</span>;
  if (query.isError)
    return (
      <span role="alert" className="inline-flex items-center">
        <span className="sr-only">{L.failed}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 gap-1 px-2 text-xs"
          title={L.failed}
          onClick={() => void query.refetch()}
        >
          <RotateCw className="size-3" aria-hidden="true" />
          {L.retry}
        </Button>
      </span>
    );
  return (
    <div className={cn("min-w-0", query.isFetching && "opacity-70")} aria-live="polite">
      {query.line && query.data ? (
        <PriceCheckChip line={query.line} thresholdPercent={query.data.thresholdPercent} />
      ) : (
        <p role="status" className="text-ink-secondary text-xs">
          {L.checking}
        </p>
      )}
    </div>
  );
}
