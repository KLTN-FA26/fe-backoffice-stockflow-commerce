// @vitest-environment node
/**
 * Khoá lưu trình duyệt đi qua `STORAGE_KEYS` (CLAUDE.md: storage key → `STORAGE_KEYS`) theo kiểu
 * `stockflow:admin:<khu>:config` — không khai lẻ trong feature hay file nhãn (BO1-12). Quét các màn mới của đợt 1.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { STORAGE_KEYS } from "./storage-keys";

const SRC = path.resolve(process.cwd(), "src");
/** Màn mới của đợt 1 có số dòng / trang lưu theo trình duyệt. */
const SCANNED = [
  "features/lot-trace",
  "features/stock-summary",
  "features/payment-schedule",
  "features/order-progress",
  "constants/labels-order-progress.ts",
];

function sourceFiles(entry: string): string[] {
  const full = path.join(SRC, entry);
  if (statSync(full).isFile()) return [full];
  return readdirSync(full).flatMap((name) => sourceFiles(path.join(entry, name)));
}

describe("STORAGE_KEYS — khoá lưu trình duyệt của các màn đợt 1", () => {
  it("không file nào của các màn mới tự khai chuỗi khoá `stockflow…`", () => {
    const offenders = SCANNED.flatMap(sourceFiles)
      .filter((file) => /\.(ts|tsx)$/.test(file) && !/\.test\.tsx?$/.test(file))
      .filter((file) => /["'`]stockflow[.:]/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(SRC, file).replaceAll("\\", "/"));
    expect(offenders).toEqual([]);
  });

  it.each([
    ["adminLotTraceConfig", "stockflow:admin:inventory:lots:config"],
    ["adminStockSummaryConfig", "stockflow:admin:reports:stock-summary:config"],
    ["adminPaymentSchedulesConfig", "stockflow:admin:payment-schedules:config"],
    ["adminOrderProgressConfig", "stockflow:admin:order-progress:config"],
  ])("%s = %s", (key, value) => {
    expect((STORAGE_KEYS as Record<string, unknown>)[key]).toBe(value);
  });

  it("không hai khoá trùng giá trị", () => {
    const values = Object.values(STORAGE_KEYS).filter((value) => typeof value === "string");
    expect(new Set(values).size).toBe(values.length);
  });
});
