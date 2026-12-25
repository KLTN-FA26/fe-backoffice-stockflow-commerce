"use client";

import { useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";

import {
  PICK_LINE_LABELS,
  PICK_STATUS,
  PUT_BACK_LABELS,
  UI_LABELS,
  WORKSPACE_PATHS,
} from "@/constants";
import { useWorkspaceHref } from "@/lib/workspace";
import { isConfirmableLine } from "@/features/fulfillment/pick-line-lifecycle";
import {
  awaitingPutBackCount,
  needsLinePlanning,
  pickProgress,
  shortLineCount,
} from "@/features/fulfillment/pick-line-selectors";
import { Alert } from "@/components/shared/Alert";
import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { Section } from "../primitives";
import { PickLinesTable } from "./PickLinesTable";
import { PlanLinesNotice } from "./PlanLinesNotice";

import type { PickWalk } from "@/features/fulfillment/pick-line-api";
import type { FulfillmentTask, PickLine } from "@/features/fulfillment/types";
import type { ComponentProps, ReactNode } from "react";

const L = PICK_LINE_LABELS;
// Nền trắng + viền + bóng như ô của toolbar (nổi trên nền F6), cao bằng nút "Bắt đầu lấy" bên cạnh
const CARTONS_INPUT_CLASS =
  "border-border-default bg-bg-surface text-ink-primary placeholder:text-ink-tertiary focus-visible:border-brand focus-visible:ring-brand/20 h-(--action-h) w-24 rounded-(--action-radius) text-[0.8125rem] tabular-nums shadow-(--control-shadow)";

/**
 * Danh sách dòng lấy hàng của task (BE `GET /tasks/{id}/pick-lines`, docs 07 §4.2): tiến độ, bảng theo lộ trình
 * (mỗi dòng một thùng LPN), số dòng chờ trả về kệ khi đơn đã huỷ và đơn tạm giữ vì dòng thiếu (X-SHORT: BE đưa đơn
 * sang ON_HOLD tới khi phân bổ lại).
 */
export function PickLinesSection({
  task,
  lines,
  isPending,
  error,
  onRetry,
  canOpenPutBacks = false,
  onStart,
  footer,
  ...table
}: {
  task: FulfillmentTask;
  lines: readonly PickLine[] | undefined;
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
  /** Người xem có `fulfillment-picking:READ` → hiện link sang hàng đợi trả về kệ. */
  canOpenPutBacks?: boolean;
  /** Bấm "Bắt đầu lấy": thùng đã tick và / hoặc số thùng gần nhất (BE #579: gửi cả hai = n gần nhất trong số đã chọn). */
  onStart?: (walk: PickWalk) => void;
  /** Dưới bảng (vd nút "Xác nhận lấy hết"). */
  footer?: ReactNode;
} & Omit<ComponentProps<typeof PickLinesTable>, "lines">) {
  const putBacksHref = useWorkspaceHref()(WORKSPACE_PATHS.putBacks);
  function body() {
    if (error) {
      return (
        <Alert tone="danger" title={L.loadError}>
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto p-0 align-baseline"
            onClick={onRetry}
          >
            {UI_LABELS.common.retry}
          </Button>
        </Alert>
      );
    }
    if (isPending || !lines) return <Skeleton className="h-40 w-full" />;
    if (needsLinePlanning(task, lines)) {
      return <PlanLinesNotice taskId={task.taskId} canPlan={table.canSelect} />;
    }
    if (lines.length === 0) {
      // BE lập dòng lúc tạo task; task cũ hơn được lập lúc bắt đầu lấy hàng
      const text = task.pickStatus === PICK_STATUS.PENDING ? L.notPlanned : L.noLines;
      return <p className="text-ink-secondary text-[0.8125rem]">{text}</p>;
    }
    const awaiting = awaitingPutBackCount(task, lines);
    // Đơn huỷ thì dòng Thiếu vẫn giữ SHORT (BE chỉ huỷ dòng Open) — "tạm giữ chờ phân bổ lại" chỉ khi đang lấy, hoặc
    // khi task Staged có thùng ở khu chờ xuất bị báo / kiểm kê thấy thiếu (docs 20 §4.9 bước 4)
    const shortLines =
      task.pickStatus === PICK_STATUS.PICKING || task.pickStatus === PICK_STATUS.STAGED
        ? shortLineCount(lines)
        : 0;
    const { picked, total } = pickProgress(lines);
    const skuCount = new Set(lines.map((line) => line.sku)).size;
    return (
      <div className="space-y-3">
        {awaiting > 0 && (
          <Alert tone="warning" title={L.awaitingPutBack(awaiting)}>
            {canOpenPutBacks ? (
              // Hàng đợi trả về kệ của cùng kho trong tab theo kho
              <Link href={putBacksHref} className="text-accent-text font-medium hover:underline">
                {PUT_BACK_LABELS.openQueue}
              </Link>
            ) : null}
          </Alert>
        )}
        {shortLines > 0 && (
          <Alert tone="warning" title={L.onHoldForShort(shortLines)}>
            {null}
          </Alert>
        )}
        {/* Đầu trang đã có tiến độ của từng SKU: tổng số thùng chỉ thêm khi phiếu có nhiều SKU và chưa lấy đủ */}
        {picked < total && skuCount > 1 && (
          <p className="text-ink-primary text-[0.8125rem] font-medium tabular-nums">
            {L.progress(picked, total)}
          </p>
        )}
        <PickLinesTable lines={lines} {...table} />
        {footer}
      </div>
    );
  }

  const [cartonsText, setCartonsText] = useState("");
  const cartons = Number.parseInt(cartonsText, 10);
  const validCartons = Number.isInteger(cartons) && cartons >= 1 ? cartons : null;
  const count = table.selectedIds.size;
  // Không còn thùng chờ lấy thì không còn gì để bắt đầu — việc kế tiếp là "Hoàn tất lấy hàng"
  const start = table.canSelect && !!lines?.some(isConfirmableLine) && (
    <>
      <label className="text-ink-secondary flex items-center gap-2 text-[0.8125rem]">
        {L.cartonsInput}
        <Input
          type="number"
          min={1}
          inputMode="numeric"
          placeholder={L.cartonsPlaceholder}
          value={cartonsText}
          onChange={(event) => setCartonsText(event.target.value)}
          className={CARTONS_INPUT_CLASS}
        />
        {L.cartonsUnit}
      </label>
      <Button
        type="button"
        className={TOOLBAR_ACTION_CLASS}
        disabled={!onStart}
        onClick={() => onStart?.({ lineIds: [...table.selectedIds], cartons: validCartons })}
      >
        <Play className="size-4" aria-hidden="true" />
        {L.startPick(count > 0 ? count : (validCartons ?? 0))}
      </Button>
    </>
  );

  return (
    <Section
      bare
      actionsBottom
      title={L.sectionTitle}
      description={start ? L.sectionDescription : undefined}
      actions={start}
    >
      {body()}
    </Section>
  );
}
