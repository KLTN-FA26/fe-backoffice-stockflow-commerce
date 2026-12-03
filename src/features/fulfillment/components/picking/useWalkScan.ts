"use client";

import { useState } from "react";

import { PICK_LINE_LABELS } from "@/constants";
import { isConfirmableLine } from "@/features/fulfillment/pick-line-lifecycle";
import { sameScannedCode } from "@/features/fulfillment/pick-line-selectors";

import type { PickLine, PickRouteStop } from "@/features/fulfillment/types";
import type { PickShelfRef } from "./PickRouteSection";

/**
 * Hộp quét của màn đi lượt: bin (hoặc kệ) đang mở + thùng của nó trong lượt — giữ cả thùng vừa lấy để hộp hiện dấu tích
 * (lộ trình gọi lại sau mỗi lần quét chỉ còn dòng chờ lấy). `shelf`: mở từ nút "Báo thiếu ở kệ …", chỉ để báo thiếu.
 * `atLocation`: vị trí picker vừa quét đúng — thùng kế cùng bin / báo thiếu không bắt quét lại.
 */
export function useWalkScan(
  stops: readonly PickRouteStop[] | undefined,
  lines: readonly PickLine[] | undefined,
) {
  const [scan, setScan] = useState<{
    location: string;
    lineIds: readonly string[];
    shelf?: string;
  } | null>(null);
  const [shortMode, setShortMode] = useState(false);
  const [atLocation, setAtLocation] = useState<string | null>(null);
  const [lastDone, setLastDone] = useState<string | null>(null);

  const byId = new Map(lines?.map((line) => [line.lineId, line]));
  const binLines = (scan?.lineIds ?? []).flatMap((id) => byId.get(id) ?? []);
  // Thùng gợi ý: chờ lấy đầu tiên; quét LPN thùng khác cùng bin vẫn được (`resolveLine`). Hết thùng → hộp đóng
  const active = binLines.find(isConfirmableLine);
  const idsAt = (match: (code: string) => boolean) =>
    stops?.filter((stop) => match(stop.locationCode)).flatMap((stop) => stop.lineIds) ?? [];
  const hasOpen = (ids: readonly string[]) =>
    ids.some((id) => {
      const line = byId.get(id);
      return !!line && isConfirmableLine(line);
    });

  /** Mở hộp quét của một bin; false khi bin không có thùng chờ lấy trong lượt. `scanned`: vừa quét tem bin. */
  const openAt = (code: string, scanned = false): boolean => {
    const location =
      stops?.find((s) => sameScannedCode(code, s.locationCode))?.locationCode ?? code;
    const ids = idsAt((stopCode) => stopCode === location);
    if (!hasOpen(ids)) return false;
    setScan({ location, lineIds: ids });
    setShortMode(false);
    if (scanned) setAtLocation(location);
    return true;
  };
  /** Báo thiếu nhiều thùng của cả một kệ — thùng của lượt trên mọi bin của kệ. */
  const openShelf = (shelf: PickShelfRef) => {
    const bins = new Set(shelf.binCodes);
    setScan({ location: shelf.code, lineIds: idsAt((code) => bins.has(code)), shelf: shelf.code });
    setShortMode(true);
  };
  const close = () => {
    setScan(null);
    setShortMode(false);
  };

  return {
    scan,
    binLines,
    active,
    shortMode,
    atLocation,
    lastDone,
    byId,
    openAt,
    openShelf,
    close,
    startShort: () => setShortMode(true),
    /** Quay lại từ báo thiếu: theo kệ thì đóng hộp, theo bin thì về thẻ quét của bin. */
    backFromShort: () => (scan?.shelf ? close() : setShortMode(false)),
    shortDone: () => {
      setLastDone(null);
      if (scan?.shelf || !scan) close();
      else {
        setShortMode(false);
        setAtLocation(scan.location);
      }
    },
    locationScanned: setAtLocation,
    confirmed: (line: PickLine) => {
      setLastDone(PICK_LINE_LABELS.done(line.sequenceNo));
      setAtLocation(line.locationCode);
    },
  };
}

export type WalkScan = ReturnType<typeof useWalkScan>;
