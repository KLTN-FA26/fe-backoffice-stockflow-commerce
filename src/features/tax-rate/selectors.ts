import type { TaxClassRate } from "./types";

/** "8%", "5,5%" — phần trăm kiểu Việt, bỏ số 0 thừa. */
export function formatRate(rate: number): string {
  return `${rate.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`;
}

/** Thuế suất gốc của một nhóm (ngoài mọi kỳ), null khi BE không trả nhóm đó. */
export function classRate(classes: readonly TaxClassRate[], taxClass: string): number | null {
  return classes.find((c) => c.taxClass === taxClass)?.rate ?? null;
}
