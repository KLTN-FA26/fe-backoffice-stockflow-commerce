import { SHORTFALL_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format/number";

import {
  shortfallChoiceLabel,
  shortfallReasonLabel,
  thresholdText,
} from "../../shortfall-card-lifecycle";

import type { ShortfallCard } from "../../shortfall-card-schemas";

const L = SHORTFALL_LABELS;
const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem]";

/** Dòng thiếu theo SKU (docs 17 §4.16 bước 69): thùng của shipment, đã nhận, thiếu, lý do. */
function ShortfallLines({ lines }: { lines: ShortfallCard["lines"] }) {
  return (
    <ul aria-label={L.lines.sku} className="space-y-1 text-[0.8125rem]">
      {lines.map((line) => (
        <li key={line.orderLineId} className="flex flex-wrap items-baseline gap-x-2">
          <span className={`text-ink-primary ${MONO}`}>{line.sku}</span>
          {line.productName && <span className="text-ink-secondary">{line.productName}</span>}
          <span className="text-ink-tertiary text-xs tabular-nums">
            {`${L.lines.shipment} ${formatNumber(line.shipmentCartons)} · ${L.lines.received} ${formatNumber(line.receivedCartons)} · `}
            <span className="text-danger font-medium">
              {`${L.lines.missing} ${formatNumber(line.missingCartons)}`}
            </span>
          </span>
          {line.reasons.length > 0 && (
            <span className="text-ink-secondary text-xs">
              {line.reasons.map(shortfallReasonLabel).join(", ")}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Ba hướng (bước 71): hướng đã chọn đánh dấu; hướng không còn làm được ghi rõ. */
function ShortfallOptions({ card }: { card: ShortfallCard }) {
  if (card.options.length === 0) return null;
  return (
    <ul className="space-y-1 text-xs">
      {card.options.map((option) => {
        const chosen = option.choice === card.choice;
        return (
          <li key={option.choice} className={option.available ? "" : "text-ink-tertiary"}>
            <span className={chosen ? "text-ink-primary font-semibold" : "text-ink-primary"}>
              {chosen ? "● " : "○ "}
              {shortfallChoiceLabel(option.choice, option.targetBatchSeq)}
            </span>
            <span className="text-ink-secondary">
              {": "}
              {option.available ? (option.note ?? L.choiceHints[option.choice]) : L.unavailable}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Thân thẻ: dòng thiếu, câu ngưỡng (bước 70), các hướng. */
export function ShortfallCardBody({ card }: { card: ShortfallCard }) {
  return (
    <div className="space-y-2">
      <ShortfallLines lines={card.lines} />
      <p className="text-ink-secondary text-xs">{thresholdText(card)}</p>
      <ShortfallOptions card={card} />
    </div>
  );
}
