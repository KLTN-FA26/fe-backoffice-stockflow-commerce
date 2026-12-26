/**
 * Selector thuần của "Việc của bạn" (Kiểu C): gom hàng theo phân hệ, xếp thẻ theo mức khẩn, chia thẻ thành các hàng cân
 * đối trên lưới 12 cột, cộng tổng cho dòng tóm tắt. Hàng 0 tách ra khỏi lưới khi đã có đủ số (`splitIdle`). Không đoán số: hàng chưa tải xong / lỗi làm tổng thành "chưa biết"
 * (`undefined`), không bao giờ thành 0.
 */
import { WORK_QUEUE_LABELS } from "@/constants/dashboard";

import { WORK_AREAS } from "./work-areas";

import type { WorkAreaDef, WorkPlacement } from "./work-areas";
import type { WorkRowAge } from "./work-home-ages";
import type { WorkQueueItem } from "./work-queue-item";
import type { WorkQueueRow } from "./work-queue-row";

export type WorkRowStatus = "loading" | "ready" | "error";

export interface WorkRowState {
  row: WorkQueueRow;
  /** Phân hệ + mức; vắng ở hàng không thuộc lưới việc (vd bảng trạng thái của trang quản trị). */
  placement?: WorkPlacement | undefined;
  count: number | undefined;
  status: WorkRowStatus;
  retry: () => void;
  /** Mục chờ lâu nhất (HOP-DONG-API-A §3) — chỉ hàng BE trả thời điểm chờ, khi hàng có việc. */
  age?: WorkRowAge | undefined;
  /** The document itself, when the queue holds exactly one and the viewer may open it. */
  item?: WorkQueueItem | undefined;
}

export interface WorkAreaModel {
  area: WorkAreaDef;
  /** Việc của người xem (quá hạn + cần làm), theo thứ tự khai báo. */
  own: WorkRowState[];
  /** Việc đang chờ người khác — hiện mờ ở cuối thẻ. */
  waiting: WorkRowState[];
  /** Tổng việc của người xem (bỏ hàng tập con); `undefined` khi còn hàng chưa biết số. */
  total: number | undefined;
}

/** `undefined` = chưa biết. */
export interface WorkSummary {
  items: number | undefined;
  overdue: number | undefined;
  waiting: number | undefined;
}

const hasWork = (state: WorkRowState): boolean =>
  state.status === "ready" && (state.count ?? 0) > 0;

const isWaiting = (state: WorkRowState): boolean => state.placement?.kind === "waiting";

/** Phần đã quá hạn của một hàng: cả hàng quá hạn, hoặc số báo giá quá mốc nhắc trong hàng "Báo giá chưa trả lời". */
export function lateCount(state: WorkRowState): number {
  if (!hasWork(state)) return 0;
  const count = state.count ?? 0;
  return state.placement?.kind === "overdue" ? count : Math.min(state.age?.late ?? 0, count);
}

const lateTotal = (states: readonly WorkRowState[]): number =>
  states.reduce((total, state) => total + lateCount(state), 0);

/**
 * Việc của người xem: hàng của họ, cộng phần quá hạn của hàng đang chờ người khác — quá mốc nhắc thì đến lượt họ gọi lại.
 */
function ownTotal(states: readonly WorkRowState[]): number | undefined {
  const own = sumCounts(states.filter((state) => !isWaiting(state)));
  return own === undefined ? undefined : own + lateTotal(states.filter(isWaiting));
}

/**
 * Cộng số của các hàng; một hàng chưa biết số → cả tổng chưa biết. Hàng tập con (`partOf`) không cộng lại, trừ khi
 * `withSubsets` (tổng "quá hạn": hàng tập con chính là phần quá hạn của hàng cha).
 */
export function sumCounts(
  states: readonly WorkRowState[],
  withSubsets = false,
): number | undefined {
  let total = 0;
  for (const state of states) {
    if (state.placement?.partOf && !withSubsets) continue;
    if (state.status !== "ready" || state.count === undefined) return undefined;
    total += state.count;
  }
  return total;
}

/**
 * Thứ tự thẻ chỉ theo cấu trúc (thẻ có việc của mình trước, thẻ chỉ có việc chờ người khác sau), không theo số đếm: số về
 * không làm thẻ đổi chỗ. Việc quá hạn đã nổi lên ở dải "Làm ngay".
 */
function rankOf(model: WorkAreaModel): number {
  return model.own.length > 0 ? 0 : 1;
}

/**
 * Thẻ phân hệ: mọi hàng người xem có quyền (kể cả hàng 0); chỉ bỏ phân hệ không có hàng nào được phép — không bỏ thẻ vì
 * rỗng việc. Xếp theo `rankOf`, cùng mức giữ thứ tự luồng nghiệp vụ.
 */
export function buildWorkAreas(states: readonly WorkRowState[]): WorkAreaModel[] {
  const models = WORK_AREAS.map((area) => {
    const rows = states.filter((state) => state.placement?.area === area.key);
    return {
      area,
      own: rows.filter((state) => !isWaiting(state)),
      waiting: rows.filter(isWaiting),
      total: ownTotal(rows),
    };
  }).filter((model) => model.own.length + model.waiting.length > 0);
  return models
    .map((model, index) => ({ model, index, rank: rankOf(model) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ model }) => model);
}

/**
 * Chữ "quá hạn" cần thêm cho một hàng quá hạn (thẻ trên hàng + tên truy cập): `undefined` khi hàng khai nhãn đã nói "quá
 * hạn" (`labelSaysOverdue`) — không lặp từ, tên truy cập vẫn nói "quá hạn" đúng một lần.
 */
export function overdueNote(state: WorkRowState): string | undefined {
  if (state.placement?.kind !== "overdue" || state.placement.labelSaysOverdue) return undefined;
  return WORK_QUEUE_LABELS.overdueTag;
}

/**
 * Tách hàng đã có số và bằng 0 khỏi lưới việc (chủ dự án duyệt 23/12/2026: hàng 0 gộp thành "N mục không có việc"). Chỉ tách
 * khi mọi hàng đã tải xong lần đầu, nên lưới co lại đúng một lần; hàng lỗi vẫn ở lưới để thử lại.
 */
export function splitIdle(states: readonly WorkRowState[]): {
  active: readonly WorkRowState[];
  idle: readonly WorkRowState[];
} {
  if (states.some((state) => state.status === "loading")) return { active: states, idle: [] };
  const isIdle = (state: WorkRowState) => state.status === "ready" && state.count === 0;
  return {
    active: states.filter((state) => !isIdle(state)),
    idle: states.filter(isIdle),
  };
}

/** Hàng quá hạn có việc — nội dung dải "Làm ngay". */
export const urgentRows = (states: readonly WorkRowState[]): WorkRowState[] =>
  states.filter((state) => state.placement?.kind === "overdue" && hasWork(state));

/**
 * Ba số của dòng đầu trang. Phần quá hạn của hàng đang chờ người khác tính vào việc của người xem và vào số quá hạn, không
 * tính lại ở số đang chờ. `agesPending`: chưa biết bao nhiêu báo giá đã quá mốc nhắc thì chưa nói tổng nào.
 */
export function summarize(states: readonly WorkRowState[], agesPending = false): WorkSummary {
  if (agesPending) return { items: undefined, overdue: undefined, waiting: undefined };
  const waiting = states.filter(isWaiting);
  const waitingTotal = sumCounts(waiting);
  const overdueRows = states.filter((state) => state.placement?.kind === "overdue");
  return {
    items: ownTotal(states),
    overdue: sumCounts(overdueRows, true) === undefined ? undefined : lateTotal(states),
    waiting: waitingTotal === undefined ? undefined : waitingTotal - lateTotal(waiting),
  };
}

/** Mọi hàng đã có số và đều bằng 0 — nhãn "hết việc" trên lưới (lưới thẻ vẫn hiện với số 0). */
export const isClearDay = (states: readonly WorkRowState[]): boolean =>
  states.length > 0 && states.every((state) => state.status === "ready" && state.count === 0);

/**
 * Chia `count` thẻ thành các hàng cân đối, mỗi hàng tối đa `perRow` thẻ, hàng trên nhiều hơn khi lẻ (5 → 3 + 2,
 * 4 → 2 + 2 khi tối đa 3, 7 → 4 + 3 khi tối đa 4). Trả về số cột (trên 12) của từng thẻ theo thứ tự — mọi hàng lấp đủ 12
 * cột, không có thẻ lẻ loi hay lỗ trống.
 */
export function balancedSpans(count: number, perRow: number): number[] {
  if (count <= 0) return [];
  const rows = Math.ceil(count / perRow);
  const spans: number[] = [];
  for (let index = 0; index < rows; index++) {
    const size = Math.floor(count / rows) + (index < count % rows ? 1 : 0);
    for (let item = 0; item < size; item++) spans.push(12 / size);
  }
  return spans;
}
