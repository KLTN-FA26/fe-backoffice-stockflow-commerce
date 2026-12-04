import { useRef, useState } from "react";

import { MOVE_LIMITS, MOVE_MESSAGES } from "@/constants/move";

import { ApiError } from "@/lib/api/error";

import { getCarton } from "./api";
import { cartonProblem, normalizeLpn, toScanned } from "./selectors";

import type { Carton, ScannedCarton } from "./types";

export type ScanFeedback = { tone: "positive" | "danger" | "info"; text: string };

const unverified = (lpn: string): ScannedCarton => ({
  lpn,
  sku: null,
  lotNumber: null,
  onHand: null,
  locationCode: null,
});

/**
 * Danh sách thùng của một lệnh chuyển (docs 11 §4.1 bước 1). Mỗi LPN quét được tra `GET /inventory/stock-packages/{lpn}`
 * rồi mới thêm; thùng giữ cho đơn (BR-05), không In Stock (BR-04) hoặc ở kho khác (BR-01) bị báo đỏ và KHÔNG thêm.
 * Không có quyền tra (`canLookup` false) → thêm thẳng LPN, BE kiểm khi gửi. `onChange` nhận danh sách mới sau mỗi lần
 * thêm / bỏ.
 */
export function useCartonScan({
  prefix,
  canLookup,
  onChange,
}: {
  prefix: string;
  canLookup: boolean;
  onChange?: (cartons: ScannedCarton[]) => void;
}) {
  const [cartons, setCartons] = useState<ScannedCarton[]>([]);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [pending, setPending] = useState(false);
  // Danh sách mới nhất cho handler chạy sau `await` (tra thùng): state của lần render cũ có thể đã lỗi thời.
  const latest = useRef<ScannedCarton[]>([]);

  const apply = (next: ScannedCarton[]) => {
    latest.current = next;
    setCartons(next);
    onChange?.(next);
  };
  const reject = (tone: ScanFeedback["tone"], text: string) => {
    setFeedback({ tone, text });
    return false;
  };
  const has = (lpn: string) => latest.current.some((row) => row.lpn === lpn);
  const full = () => latest.current.length >= MOVE_LIMITS.lpnsMax;

  /** Thêm một thùng đã tra (vd từ bộ tìm) — cùng luật với quét. Trả `true` khi thùng vào danh sách. */
  const add = (carton: Carton): boolean => {
    const problem = cartonProblem(carton, prefix);
    if (problem) return reject("danger", problem);
    const lpn = normalizeLpn(carton.lpn);
    if (has(lpn)) return reject("info", MOVE_MESSAGES.duplicate(lpn));
    if (full()) return reject("danger", MOVE_MESSAGES.tooManyCartons);
    apply([...latest.current, toScanned(carton)]);
    setFeedback({ tone: "positive", text: MOVE_MESSAGES.scanned(lpn) });
    return true;
  };

  /** Tra một LPN rồi thêm (nhập tay / chọn ở ô LPN). Trả `true` khi thùng vào danh sách. */
  const scan = async (raw: string): Promise<boolean> => {
    const lpn = normalizeLpn(raw);
    if (lpn.length > MOVE_LIMITS.lpnLength) return reject("danger", MOVE_MESSAGES.lpnLength);
    if (has(lpn)) return reject("info", MOVE_MESSAGES.duplicate(lpn));
    if (!canLookup) {
      if (full()) return reject("danger", MOVE_MESSAGES.tooManyCartons);
      apply([...latest.current, unverified(lpn)]);
      setFeedback({ tone: "info", text: MOVE_MESSAGES.addedUnverified(lpn) });
      return true;
    }
    setPending(true);
    try {
      return add(await getCarton(lpn));
    } catch (error: unknown) {
      const missing = error instanceof ApiError && error.status === 404;
      return reject(
        "danger",
        missing ? MOVE_MESSAGES.notFound(lpn) : MOVE_MESSAGES.lookupFailed(lpn),
      );
    } finally {
      setPending(false);
    }
  };

  const remove = (lpn: string) => apply(latest.current.filter((row) => row.lpn !== lpn));
  const clear = () => {
    apply([]);
    setFeedback(null);
  };

  return { cartons, feedback, pending, scan, add, remove, clear };
}
