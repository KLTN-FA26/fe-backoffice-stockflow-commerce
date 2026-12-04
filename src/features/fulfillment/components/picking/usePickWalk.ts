"use client";

import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  useQueryStates,
} from "nuqs";

import type { PickWalk } from "@/features/fulfillment/pick-line-api";

const PARSERS = {
  /** lineId của các thùng chọn cho lượt này (BE #579 `lineIds`). */
  walk: parseAsArrayOf(parseAsString),
  /** Số thùng gần nhất của lượt (BE #579 `cartons`, ≥ 1). */
  cartons: parseAsInteger,
  /** Không chọn thùng nào → lượt đi hết các dòng OPEN (BE: không gửi tham số). */
  walkAll: parseAsBoolean,
};

/**
 * Lượt lấy hàng đang đi — trên URL (BE không lưu lựa chọn; F5 / gửi link vẫn giữ lượt). Có thùng chọn, số thùng hoặc
 * "lấy hết" → màn đi lộ trình + quét; không có → màn chọn thùng.
 */
export function usePickWalk() {
  const [{ walk: lineIds, cartons, walkAll }, setParams] = useQueryStates(PARSERS);
  const current: PickWalk = { lineIds: lineIds ?? [], cartons };
  return {
    walk: current,
    active: (lineIds?.length ?? 0) > 0 || cartons != null || walkAll === true,
    start: (next: PickWalk) => {
      const chosen = next.lineIds?.length ? [...next.lineIds] : null;
      const count = next.cartons ?? null;
      void setParams({
        walk: chosen,
        cartons: count,
        walkAll: !chosen && count == null ? true : null,
      });
    },
    stop: () => void setParams({ walk: null, cartons: null, walkAll: null }),
  };
}
