import { WAREHOUSE_FLOOR_LABELS as L } from "@/constants/warehouse-floor";

/** Thanh thùng chia đoạn: đã xong · báo thiếu · còn lại — thấy ngay tiến độ và thiếu hàng. */
export function SegmentBar({
  picked,
  short,
  total,
  label,
}: {
  picked: number;
  short: number;
  total: number;
  /** Nhãn cho trình đọc màn hình khi thanh không phải tiến độ lấy hàng. */
  label?: string;
}) {
  const pct = (n: number) => `${total > 0 ? (n / total) * 100 : 0}%`;
  return (
    <span
      role="img"
      aria-label={
        label ??
        `${L.progressLegend.picked} ${picked}, ${L.progressLegend.short} ${short}, ${L.progressLegend.open} ${Math.max(0, total - picked - short)} / ${total}`
      }
      className="bg-bg-muted flex h-1.5 w-full max-w-64 overflow-hidden rounded-full"
    >
      <span className="bg-dot-positive h-full" style={{ width: pct(picked) }} />
      <span className="bg-dot-danger h-full" style={{ width: pct(short) }} />
    </span>
  );
}
