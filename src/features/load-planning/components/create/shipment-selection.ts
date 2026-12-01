import {
  createPlanFingerprint,
  hasCreatePlanRequestId,
} from "@/features/load-planning/request-ids";

import type { CandidateShipment, CreatePlanInput } from "@/features/load-planning/plan-types";

/**
 * Lô gửi đi khi lập kế hoạch. Thường chỉ gửi các lô còn trong danh sách ứng viên (lô bị kế hoạch khác lấy mất thì bỏ,
 * không gửi id mồ côi). NGOẠI LỆ: đã có `requestId` nhớ cho đúng lựa chọn này nghĩa là một lần gửi trước mất phản hồi
 * — BE có thể đã tạo bản nháp và giữ các lô đó, nên chúng không còn trong ứng viên. Khi đó gửi nguyên lựa chọn để
 * `requestId` cũ được replay thay vì bị chặn ở bước kiểm tra và để lại bản nháp mồ côi giữ lô.
 */
export function shipmentIdsToSend(
  selected: readonly string[],
  known: ReadonlySet<string>,
  rest: Omit<CreatePlanInput, "requestId" | "shipmentIds">,
): string[] {
  const replay = hasCreatePlanRequestId(
    createPlanFingerprint({ ...rest, shipmentIds: [...selected] }),
  );
  return replay ? [...selected] : selected.filter((id) => known.has(id));
}

/**
 * VC-13 (HOP-DONG-API §1.11): khi tắt ghép đơn, một kế hoạch chỉ gồm hàng của MỘT khách tới MỘT địa chỉ. Khoá giao của lô đã
 * chọn đầu tiên (theo thứ tự danh sách) khoá các lô khác khoá; bật ghép đơn / chưa chọn gì / BE cũ không gửi khoá → `null`
 * (không khoá). Chỉ báo trước — BE chặn (409 LOAD_PLAN_CONSOLIDATION_OFF).
 */
export function lockedDeliveryKey(
  candidates: readonly Pick<CandidateShipment, "shipmentId" | "deliveryKey">[],
  selected: ReadonlySet<string>,
  consolidationAllowed: boolean | null,
): string | null {
  if (consolidationAllowed !== false) return null;
  return candidates.find((c) => selected.has(c.shipmentId) && c.deliveryKey)?.deliveryKey ?? null;
}

/** Lô bị khoá vì khác khách / địa chỉ với lô đã chọn (lô đang chọn thì không khoá — người dùng vẫn bỏ chọn được). */
export function blockedShipmentIds(
  candidates: readonly Pick<CandidateShipment, "shipmentId" | "deliveryKey">[],
  selected: ReadonlySet<string>,
  key: string | null,
): ReadonlySet<string> {
  if (key === null) return new Set();
  return new Set(
    candidates
      .filter((c) => !selected.has(c.shipmentId) && !!c.deliveryKey && c.deliveryKey !== key)
      .map((c) => c.shipmentId),
  );
}

/**
 * "Chọn tất cả" khi tắt ghép đơn: chỉ các lô cùng khoá giao với lô đã chọn, chưa chọn gì thì cùng khoá với lô đầu danh sách
 * (`ordered` đã sắp theo giờ sẵn sàng) — không bao giờ tạo ra một lựa chọn BE sẽ từ chối.
 */
export function selectableForAll(
  ordered: readonly Pick<CandidateShipment, "shipmentId" | "deliveryKey">[],
  key: string | null,
  consolidationAllowed: boolean | null,
): string[] {
  if (consolidationAllowed !== false) return ordered.map((c) => c.shipmentId);
  const target = key ?? ordered.find((c) => c.deliveryKey)?.deliveryKey ?? null;
  return ordered
    .filter((c) => target === null || !c.deliveryKey || c.deliveryKey === target)
    .map((c) => c.shipmentId);
}

/**
 * D58 §2.H × VC-13: lô đi cùng (hàng giao lại của CÙNG đơn — HOP-DONG-API §1.11 "redelivery riders are of the same order")
 * dùng chung khoá giao với lô được chọn, nên thường đi qua khoá. Phòng khi không như vậy: lô đi cùng khác khoá (`key`, hoặc
 * khoá của chính lô vừa chọn khi chưa khoá) KHÔNG được tự thêm — cảnh báo "thiếu lô đi cùng" nói việc còn lại, BE quyết.
 * Bật ghép đơn / chưa biết công tắc → giữ nguyên.
 */
export function companionsWithinKey(
  candidates: readonly Pick<CandidateShipment, "shipmentId" | "deliveryKey">[],
  shipmentId: string,
  companions: readonly string[],
  key: string | null,
  consolidationAllowed: boolean | null,
): string[] {
  if (consolidationAllowed !== false) return [...companions];
  const keyOf = new Map(candidates.map((c) => [c.shipmentId, c.deliveryKey ?? null]));
  const target = key ?? keyOf.get(shipmentId) ?? null;
  if (target === null) return [...companions];
  return companions.filter((id) => {
    const own = keyOf.get(id) ?? null;
    return own === null || own === target;
  });
}
