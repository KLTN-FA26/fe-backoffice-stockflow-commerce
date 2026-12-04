"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes";
import { discardPreview } from "@/features/load-planning/api-steps";
import { isPreviewGoneError, loadPlanErrorMessage } from "@/features/load-planning/errors";
import {
  useAcceptPreview,
  useDiscardPreview,
  usePreviewPlan,
  usePreviewVehicle,
} from "@/features/load-planning/mutations";
import { loadPlanKeys, useLoadPlan } from "@/features/load-planning/queries";

import type { PlanInputs, PlanPreview } from "@/features/load-planning/plan-types";

const P = UI_LABELS.loadPlan.preview;

/** Lần tính đang xem — để "Tính lại" chạy đúng lần đó với phiên bản kế hoạch mới nhất. */
type PreviewRequest =
  | { type: "plan"; inputs?: PlanInputs }
  | { type: "vehicle"; seq: number; addPackageIds?: string[] };

export type PreviewView = "preview" | "saved";

/** Phần các nút của trang cần để bắt đầu một lần tính (không đụng tới trạng thái xem). */
export interface PlanPreviewStarters {
  /** Đang tính: mọi nút tính khoá. */
  running: boolean;
  /** Tính cả kế hoạch (tuỳ chọn kèm đầu vào mới); lỗi báo ở đầu trang. */
  startPlan: (inputs?: PlanInputs) => void;
  /** Tính lại một xe (tuỳ chọn thêm kiện từ khay); lỗi báo ở đầu trang. */
  startVehicle: (seq: number, addPackageIds?: string[], onDone?: () => void) => void;
  /** Như `startPlan(inputs)` nhưng trả câu lỗi (null = xong) để hộp thoại tự hiện lỗi và giữ nguyên lựa chọn. */
  previewInputs: (inputs: PlanInputs) => Promise<string | null>;
}

/**
 * Kết quả tính xếp xe CHƯA lưu của trang chi tiết (XEP-THU): bản tính, cách xem (bản mới / bản đang lưu), lưu, bỏ. Chỉ là
 * state của trang (không URL, không storage). Bản tính cũ khi kế hoạch đã đổi sau lần tính (`version` khác `baseVersion`)
 * hoặc quá hạn; lúc đó không lưu được, chỉ "Tính lại" hoặc bỏ. Rời trang: cảnh báo khi tải lại / đóng tab và bỏ bản tính
 * (best-effort, BE cũng tự xoá khi hết hạn).
 */
export function usePlanPreview(loadPlanId: string, onNotice: (message: string | null) => void) {
  const queryClient = useQueryClient();
  const saved = useLoadPlan(loadPlanId).data;
  const planMutation = usePreviewPlan();
  const vehicleMutation = usePreviewVehicle();
  const acceptMutation = useAcceptPreview();
  const discardMutation = useDiscardPreview();
  const [current, setCurrent] = useState<{ preview: PlanPreview; request: PreviewRequest } | null>(
    null,
  );
  const [view, setView] = useState<PreviewView>("preview");
  // Khoá "id|hạn" của bản tính đã quá hạn (cùng id mà hạn mới là bản khác)
  const [expiredKey, setExpiredKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Đã lưu xong, đang chờ kế hoạch + bố cục tải lại để không chớp bản cũ rồi mới ra bản mới
  const [reloading, setReloading] = useState(false);
  const preview = current?.preview ?? null;

  useUnsavedChangesWarning(!!preview);

  // Rời trang khi còn bản tính: bỏ nó. Gọi thẳng API (không qua hook mutation đã gỡ), lỗi bỏ qua.
  const lastRef = useRef<{ id: string; previewId: string } | null>(null);
  useEffect(() => {
    lastRef.current = preview ? { id: loadPlanId, previewId: preview.previewId } : null;
  }, [loadPlanId, preview]);
  useEffect(
    () => () => {
      const last = lastRef.current;
      if (last)
        void discardPreview({ loadPlanId: last.id, previewId: last.previewId }).catch(() => {});
    },
    [],
  );

  // Hết hạn: bản tính chuyển sang "đã hết hạn" đúng lúc, không đợi bấm lưu
  const previewKey = preview ? `${preview.previewId}|${preview.expiresAt}` : null;
  const expiresAt = preview?.expiresAt;
  useEffect(() => {
    if (!previewKey || !expiresAt) return;
    const wait = Math.min(Math.max(Date.parse(expiresAt) - Date.now(), 0), 2 ** 31 - 1);
    const timer = setTimeout(() => setExpiredKey(previewKey), wait);
    return () => clearTimeout(timer);
  }, [previewKey, expiresAt]);

  const running = planMutation.isPending || vehicleMutation.isPending;
  const stale = !!preview && !!saved && saved.version !== preview.baseVersion;
  const expired = previewKey !== null && expiredKey === previewKey;

  /** Chạy một lần tính trên phiên bản mới nhất của kế hoạch; trả câu lỗi hoặc null. */
  async function run(request: PreviewRequest): Promise<string | null> {
    if (!saved) return null;
    const base = { loadPlanId: saved.loadPlanId, expectedVersion: saved.version };
    onNotice(null);
    try {
      const result =
        request.type === "plan"
          ? await planMutation.mutateAsync({ ...base, inputs: request.inputs })
          : await vehicleMutation.mutateAsync({
              ...base,
              seq: request.seq,
              addPackageIds: request.addPackageIds,
            });
      setCurrent({ preview: result, request });
      setView("preview");
      setSaveError(null);
      return null;
    } catch (e: unknown) {
      return loadPlanErrorMessage(e);
    }
  }

  const noticeOf = (message: string | null) => {
    if (message) onNotice(message);
  };

  const starters: PlanPreviewStarters = {
    running,
    startPlan: (inputs) => void run({ type: "plan", inputs }).then(noticeOf),
    startVehicle: (seq, addPackageIds, onDone) =>
      void run({ type: "vehicle", seq, addPackageIds }).then((message) => {
        if (message) onNotice(message);
        else onDone?.();
      }),
    previewInputs: (inputs) => run({ type: "plan", inputs }),
  };

  /** "Lưu kết quả này": gửi `baseVersion` của bản tính. Thành công hay lỗi dữ liệu cũ đều rời chế độ xem. */
  async function accept() {
    if (!preview) return;
    if (Date.parse(preview.expiresAt) <= Date.now()) {
      setExpiredKey(previewKey);
      return;
    }
    setSaveError(null);
    try {
      await acceptMutation.mutateAsync({
        loadPlanId,
        previewId: preview.previewId,
        expectedVersion: preview.baseVersion,
        kind: preview.kind,
      });
      setReloading(true);
      // Mutation đã đánh dấu cũ các query của kế hoạch; chờ bản tải lại rồi mới rời chế độ xem
      await queryClient
        .refetchQueries({ queryKey: [loadPlanKeys.all], type: "active" }, { cancelRefetch: false })
        .catch(() => {});
      setReloading(false);
      setCurrent(null);
    } catch (e: unknown) {
      // Mất mạng (chưa có phản hồi): giữ bản tính để bấm lưu lại; mọi lỗi khác: rời chế độ xem và báo
      if (!(e instanceof ApiError) || e.status === 0) {
        setSaveError(P.saveNetwork);
        return;
      }
      setCurrent(null);
      onNotice(isPreviewGoneError(e) ? P.acceptStale : loadPlanErrorMessage(e));
    }
  }

  /** "Bỏ, giữ bản cũ": rời chế độ xem ngay, không hỏi; kết quả bỏ không quan trọng. */
  function discard() {
    if (!preview) return;
    discardMutation.mutate({ loadPlanId, previewId: preview.previewId });
    setCurrent(null);
    setSaveError(null);
  }

  /** "Tính lại": cùng loại và đối số, phiên bản mới nhất. */
  function retry() {
    if (current) void run(current.request).then(noticeOf);
  }

  return {
    ...starters,
    preview,
    view,
    setView,
    stale,
    expired,
    saving: acceptMutation.isPending || reloading,
    saveError,
    accept,
    discard,
    retry,
  };
}

export type PlanPreviewState = ReturnType<typeof usePlanPreview>;
