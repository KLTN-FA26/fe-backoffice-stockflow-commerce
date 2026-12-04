/**
 * Bản nháp của trình soạn trong `sessionStorage` (theo kế hoạch + version lúc mở): tải lại trang / mất kết nối giữa chừng
 * không làm mất công chỉnh. Chỉ lưu bố cục (payload) — kiện, xe và quy tắc luôn lấy từ máy chủ lúc mở lại, nên bản nháp của
 * một version khác, hay không khớp tập xe / kiện hiện tại, bị bỏ. Mọi truy cập storage đều có thể ném lỗi (chế độ riêng tư,
 * bị chặn): lỗi thì coi như không có bản nháp.
 */

import { indexParcels, toPlacedBox, toTrayParcel } from "./parcels";
import { buildPlacementsPayload, placementSignature } from "./payload";

import type { PlacementsPayload } from "./payload";
import type { EditorState } from "./types";

const keyOf = (loadPlanId: string) => `load-plan-editor-draft:${loadPlanId}`;

interface StoredDraft {
  version: number;
  payload: PlacementsPayload;
}

export function saveDraft(loadPlanId: string, version: number, state: EditorState): void {
  try {
    const stored: StoredDraft = { version, payload: buildPlacementsPayload(state, version) };
    window.sessionStorage.setItem(keyOf(loadPlanId), JSON.stringify(stored));
  } catch {
    // không lưu được bản nháp cũng không sao
  }
}

export function clearDraft(loadPlanId: string): void {
  try {
    window.sessionStorage.removeItem(keyOf(loadPlanId));
  } catch {
    // như trên
  }
}

/**
 * Bản nháp đã lưu dựng lại trên `initial` (trạng thái vừa mở từ máy chủ), hoặc `null` nếu không có / đã cũ / không khớp /
 * giống hệt bản đang mở.
 */
export function loadDraft(
  loadPlanId: string,
  version: number,
  initial: EditorState,
): EditorState | null {
  let stored: StoredDraft;
  try {
    const raw = window.sessionStorage.getItem(keyOf(loadPlanId));
    if (!raw) return null;
    stored = JSON.parse(raw) as StoredDraft;
  } catch {
    return null;
  }
  if (stored?.version !== version || !Array.isArray(stored.payload?.vehicles)) return null;
  const parcels = indexParcels(initial);
  const seen = new Set<string>();
  const take = (ref: string) => {
    const found = parcels.get(ref);
    if (!found || seen.has(ref)) return null;
    seen.add(ref);
    return found.parcel;
  };
  const vehicles: EditorState["vehicles"][number][] = [];
  for (const current of initial.vehicles) {
    const draft = stored.payload.vehicles.find((v) => v.seq === current.seq);
    if (!draft) return null;
    const boxes = [];
    for (const box of draft.boxes) {
      const parcel = take(box.ref);
      if (!parcel) return null;
      const { xMm, yMm, zMm, wMm, hMm, dMm, orientation } = box;
      boxes.push(
        toPlacedBox(parcel, { xMm, yMm, zMm, wMm, hMm, dMm, orientation: orientation as never }),
      );
    }
    vehicles.push({ ...current, boxes });
  }
  const tray = [];
  for (const ref of stored.payload.tray ?? []) {
    const parcel = take(ref);
    if (!parcel) return null;
    tray.push(toTrayParcel(parcel));
  }
  if (seen.size !== parcels.size || stored.payload.vehicles.length !== initial.vehicles.length)
    return null;
  const restored: EditorState = { vehicles, tray };
  return placementSignature(restored) === placementSignature(initial) ? null : restored;
}
