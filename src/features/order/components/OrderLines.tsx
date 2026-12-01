import { Package, Palette } from "lucide-react";

import { formatMoney } from "@/lib/format";

import type { ReactNode } from "react";
import type { Order, OrderLine } from "../types";

type Currency = Order["currency"];

interface OrderLinesProps {
  lines: readonly OrderLine[];
  currency: Currency;
  /** Vùng hiển thị thêm dưới dòng in (lệnh sản xuất — B4). */
  renderCustomLineExtra?: (line: OrderLine) => ReactNode;
  /** Đơn đã có lô giao (BE `shipments` không rỗng) — hiện tiến độ giao từng dòng. */
  hasShipments?: boolean;
}

const BADGE =
  "inline-flex items-center gap-1 rounded-[var(--r-sm)] border px-1.5 py-0.5 text-[0.6875rem] font-medium";
// Dòng in = sản xuất → tone special (design-tokens: special = sản xuất/in)
const CUSTOM_BADGE = `${BADGE} text-special border-[color-mix(in_srgb,var(--special)_26%,transparent)] bg-[color-mix(in_srgb,var(--special)_10%,transparent)]`;
const STANDARD_BADGE = `${BADGE} text-ink-secondary border-border-default bg-bg-subtle`;

/** "Hàng in theo thiết kế" vs "Hàng sẵn" — docs 14 BR-02 (dòng in mang design snapshot). */
function LineKindBadge({ line }: { line: OrderLine }) {
  return line.isCustom ? (
    <span className={CUSTOM_BADGE}>
      <Palette className="size-3" aria-hidden="true" /> Hàng in theo thiết kế
    </span>
  ) : (
    <span className={STANDARD_BADGE}>Hàng sẵn</span>
  );
}

/**
 * Giữ hàng của dòng — BE chỉ trả mã nội bộ (`reservationIds`), một phiếu không phải một thùng, nên không đếm phiếu ra
 * thành "x/y thùng" (BO-UX-23: số phiếu giữ vô nghĩa với Sale). Đủ / thiếu theo đợt giao xem ở thẻ kho xuất.
 */
function Reservations({ ids }: { ids: readonly string[] }) {
  if (ids.length === 0) {
    return <span className="text-ink-secondary">Chưa giữ hàng</span>;
  }
  return <span className="text-ink-secondary">Đã giữ hàng ở kho xuất</span>;
}

/** "x thùng (y cái)" khi dòng đặt theo thùng, không thì "y cái" — không để "×50" thiếu đơn vị. */
function quantityText(line: OrderLine): string {
  const units = `${line.quantity.toLocaleString("vi-VN")} cái`;
  return line.cartons != null ? `${line.cartons.toLocaleString("vi-VN")} thùng (${units})` : units;
}

/**
 * Tiến độ giao từng dòng (BE PR #133). Chỉ hiện khi đơn đã có lô giao hoặc đã đóng bớt đơn vị.
 * `shippedQuantity` = mọi đơn vị đã bàn giao và chưa trả về (gồm cả đã giao). Số BE không gửi (null)
 * KHÔNG hiện thành 0 — không bịa số; đơn vị đã đóng tách riêng, không lẫn với đã bàn giao.
 */
function LineProgress({ line, hasShipments }: { line: OrderLine; hasShipments: boolean }) {
  const closed = line.cancelledQuantity;
  const hasClosed = closed !== null && closed > 0;
  if (!hasShipments && !hasClosed) return null;
  const parts: { label: string; value: number }[] = [];
  if (hasShipments && line.shippedQuantity !== null) {
    parts.push({ label: "Đã bàn giao", value: line.shippedQuantity });
  }
  if (hasShipments && line.deliveredQuantity !== null) {
    parts.push({ label: "Đã giao", value: line.deliveredQuantity });
  }
  if (hasClosed) parts.push({ label: "Không giao (đã đóng)", value: closed });
  if (parts.length === 0) return null;
  return (
    <div className="text-ink-secondary mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
      {parts.map((part) => (
        <span key={part.label}>
          {part.label}: <span className="text-ink-primary tabular-nums">{part.value}</span>
        </span>
      ))}
    </div>
  );
}

export function OrderLines({
  lines,
  currency,
  renderCustomLineExtra,
  hasShipments = false,
}: OrderLinesProps) {
  const customCount = lines.filter((line) => line.isCustom).length;
  return (
    <section className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)]">
      <h2 className="text-ink-primary mb-3 flex items-center gap-2 text-[0.9375rem] font-semibold">
        <Package className="text-accent size-4" />
        Dòng hàng ({lines.length})
        {customCount > 0 && (
          <span className="text-ink-tertiary text-xs font-normal">
            · {customCount} dòng in, {lines.length - customCount} dòng hàng sẵn
          </span>
        )}
      </h2>
      <ul className="space-y-3">
        {lines.map((line) => (
          <li
            key={line.lineId}
            aria-label={`Dòng ${line.sku}`}
            className="border-border-default rounded-[var(--r-sm)] border p-3"
          >
            <div className="flex gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-ink-primary truncate font-[family-name:var(--font-mono)] text-[0.875rem] font-semibold">
                    {line.sku}
                  </span>
                  <LineKindBadge line={line} />
                </div>
                {line.designName && (
                  <p className="text-ink-secondary mt-0.5 truncate text-xs">{line.designName}</p>
                )}
                <div className="text-ink-secondary mt-1 flex items-center gap-3 text-xs">
                  <span className="text-ink-primary tabular-nums">{quantityText(line)}</span>
                  {/* Không có giá khi người đọc không xem tiền của đơn (Kho, Điều phối SX) */}
                  {line.unitPrice !== null && (
                    <span className="font-mono tabular-nums">
                      {formatMoney(line.unitPrice, currency)}/cái
                    </span>
                  )}
                  {line.lineTotal !== null && (
                    <span className="text-ink-primary ml-auto font-mono font-medium tabular-nums">
                      {formatMoney(line.lineTotal, currency)}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 text-xs">
                  <Reservations ids={line.reservationIds} />
                </div>
                <LineProgress line={line} hasShipments={hasShipments} />
              </div>
            </div>
            {line.isCustom && renderCustomLineExtra?.(line)}
          </li>
        ))}
      </ul>
    </section>
  );
}
