/**
 * Hoàn tác / làm lại. Mỗi thao tác thành công là một bước; thao tác bị từ chối không đổi trạng thái mà để lại `notice`
 * (kèm số thứ tự để cùng một lý do lặp lại vẫn báo lại được).
 */

import { LOAD_PLANNING_LIMITS } from "@/constants";

import { applyEdit } from "./apply";
import { placementSignature } from "./payload";

import type { EditCommand, EditorState, RejectReason } from "./types";

export interface EditorHistory {
  /** Trạng thái lúc mở trình soạn; còn khác nó nghĩa là có thay đổi chưa lưu (kể cả khi bước cũ đã bị cắt khỏi `past`). */
  baseline: EditorState;
  past: readonly EditorState[];
  present: EditorState;
  future: readonly EditorState[];
  notice: { reason: RejectReason; id: number } | null;
  /** Lần nhích gần nhất (khoá lựa chọn + giờ) để gộp các lần nhích liền nhau thành một bước hoàn tác. */
  lastNudge: { key: string; at: number } | null;
}

export type HistoryAction =
  | { type: "edit"; command: EditCommand; at?: number }
  | { type: "dismissNotice" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset"; state: EditorState }
  /** Đặt lại bản đang soạn (bản nháp khôi phục) nhưng GIỮ bản lúc mở làm mốc so "có thay đổi chưa lưu". */
  | { type: "restore"; state: EditorState };

export const initHistory = (state: EditorState): EditorHistory => ({
  baseline: state,
  past: [],
  present: state,
  future: [],
  notice: null,
  lastNudge: null,
});

/**
 * Có thay đổi chưa lưu = NỘI DUNG khác bản lúc mở (vị trí / hướng / xe / khay), không phải khác tham chiếu: nhích ra rồi
 * nhích về, hay đưa ra khay rồi đặt lại đúng chỗ cũ, vẫn là "chưa đổi gì".
 */
export const isDirty = (history: EditorHistory): boolean =>
  history.present !== history.baseline &&
  placementSignature(history.present) !== placementSignature(history.baseline);

const nudgeKey = (command: EditCommand): string | null =>
  command.kind === "nudge" ? `${command.seq}|${[...command.refs].sort().join(",")}` : null;

export function historyReducer(history: EditorHistory, action: HistoryAction): EditorHistory {
  switch (action.type) {
    case "reset":
      return initHistory(action.state);
    case "restore":
      return {
        ...history,
        past: [],
        present: action.state,
        future: [],
        notice: null,
        lastNudge: null,
      };
    case "undo": {
      const previous = history.past.at(-1);
      if (!previous) return history;
      return {
        ...history,
        past: history.past.slice(0, -1),
        present: previous,
        future: [history.present, ...history.future],
        notice: null,
        lastNudge: null,
      };
    }
    case "redo": {
      const [next, ...rest] = history.future;
      if (!next) return history;
      return {
        ...history,
        past: [...history.past, history.present],
        present: next,
        future: rest,
        notice: null,
        lastNudge: null,
      };
    }
    case "dismissNotice":
      return history.notice ? { ...history, notice: null } : history;
    case "edit": {
      const result = applyEdit(history.present, action.command);
      if (!result.ok)
        return { ...history, notice: { reason: result.reason, id: (history.notice?.id ?? 0) + 1 } };
      const key = nudgeKey(action.command);
      const { at } = action;
      // Nhích liên tiếp cùng lựa chọn trong khoảng ngắn (kể cả giữ nút) = một bước hoàn tác; không có giờ thì không gộp
      const merge =
        key !== null &&
        at !== undefined &&
        history.lastNudge?.key === key &&
        at - history.lastNudge.at <= LOAD_PLANNING_LIMITS.nudgeCoalesceMs &&
        history.past.length > 0;
      return {
        ...history,
        past: merge
          ? history.past
          : [...history.past, history.present].slice(-LOAD_PLANNING_LIMITS.editorHistoryMax),
        present: result.state,
        future: [],
        notice: null,
        lastNudge: key === null || at === undefined ? null : { key, at },
      };
    }
  }
}
