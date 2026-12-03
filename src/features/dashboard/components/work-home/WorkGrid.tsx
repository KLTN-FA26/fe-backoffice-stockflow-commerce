import { cn } from "cn";

import { balancedSpans } from "../../work-home";

import type { ReactNode } from "react";

/**
 * Số cột (trên 12) của một ô ở ba bề rộng vùng nội dung (container query — sidebar thu / mở cũng đúng): hẹp tối đa 2 ô
 * một hàng, từ `@4xl` (56rem) tối đa 3, từ `@7xl` (80rem, màn khoảng 1700px) tối đa 4. Map tĩnh để Tailwind quét được.
 */
const SPANS: readonly Readonly<Record<number, string>>[] = [
  { 12: "col-span-12", 6: "col-span-6", 4: "col-span-4", 3: "col-span-3" },
  { 12: "@4xl:col-span-12", 6: "@4xl:col-span-6", 4: "@4xl:col-span-4", 3: "@4xl:col-span-3" },
  { 12: "@7xl:col-span-12", 6: "@7xl:col-span-6", 4: "@7xl:col-span-4", 3: "@7xl:col-span-3" },
];
const PER_ROW = [2, 3, 4] as const;

/** Lớp cột của từng ô cho `count` ô theo thứ tự DOM (= thứ tự đọc; bàn phím đi theo từng hàng). */
export function gridSpanClasses(count: number): string[] {
  const tiers = PER_ROW.map((perRow) => balancedSpans(count, perRow));
  return Array.from({ length: count }, (_, index) =>
    cn(tiers.map((spans, tier) => SPANS[tier]?.[spans[index] ?? 12] ?? "")),
  );
}

/**
 * Lưới 12 cột chia thành các hàng cân đối (5 ô → 3 + 2, 4 → 2 + 2): ô cùng hàng cao bằng nhau, không ô lẻ loi, không
 * lỗ trống, không xếp kiểu masonry. `cells` nhận lớp cột của ô.
 */
export function WorkGrid({ cells }: { cells: readonly ((className: string) => ReactNode)[] }) {
  const spans = gridSpanClasses(cells.length);
  return (
    <div className="@container">
      <div className="grid grid-cols-12 gap-3">
        {cells.map((cell, index) => cell(spans[index] ?? "col-span-12"))}
      </div>
    </div>
  );
}
