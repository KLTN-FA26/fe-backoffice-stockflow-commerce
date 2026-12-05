"use client";

import { useEffect, useMemo, useState } from "react";

import {
  LOAD_PLAN_EDITOR_REJECT_MESSAGES as REJECT,
  PLACEMENT_RULE_LABELS,
  UI_LABELS,
} from "@/constants";
import { Alert } from "@/components/shared/Alert";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";

import { clearDraft, loadDraft, saveDraft } from "../../editor/draft";
import { exceedsPlacementLimits } from "../../editor/payload";
import { useEditor } from "../../editor/use-editor";
import { useEditorKeys } from "../../editor/use-editor-keys";
import { useEditorIssues } from "../../editor/use-editor-issues";
import { useSaveFlow } from "../../editor/use-save-flow";
import { useUnsavedGuard } from "../../editor/use-unsaved-guard";
import { buildBoxColorMap, legendRows } from "../../lib/box-colors";

import { ConflictPanel } from "./ConflictPanel";
import { CompactOrderLegend } from "./CompactOrderLegend";
import { EditorMain } from "./EditorMain";
import { EditorSidebar } from "./EditorSidebar";
import { EditorToolbar } from "./EditorToolbar";
import { EditorVehicleTabs } from "./EditorVehicleTabs";
import { SaveBar } from "./SaveBar";
import { SelectionPanel } from "./SelectionPanel";

import type { NameByRef, OrderByRef } from "../../lib/box-colors";
import type { DoorsByType } from "../../editor/build-state";
import type { EditorState, RejectReason } from "../../editor/types";

const E = UI_LABELS.loadPlan.editor;
const NO_ORDERS: OrderByRef = new Map();
const NO_NAMES: NameByRef = new Map();
/** Thao tác không làm gì (đã sát vật cản, đã đúng hướng, không có kiện lơ lửng) thì im lặng, không hiện thông báo. */
const SILENT_REASONS: ReadonlySet<RejectReason> = new Set([
  "nudgeBlocked",
  "unchanged",
  "nothingToSettle",
]);

export interface PlacementEditorProps {
  loadPlanId: string;
  /** Trạng thái lúc mở và `version` của kế hoạch khi đó; không đổi theo dữ liệu tải lại ngầm. */
  initial: EditorState;
  openedVersion: number;
  doors: DoorsByType;
  /** Tên tiếng Việt của loại xe theo `vehicleTypeId` (như trang chi tiết); thiếu thì dùng mã xe. */
  typeNames?: ReadonlyMap<string, string>;
  /** Số đơn của từng kiện (theo id kiện) — khoá màu 3D và chú giải; vắng = chỉ phân biệt theo loại thùng. */
  orders?: OrderByRef;
  /** LPN (hoặc mã nhãn) của từng kiện theo id kiện — nhãn rê chuột và chú giải. */
  names?: NameByRef;
  onExit: () => void;
}

/**
 * Trình soạn xếp tay (port `manual-edit-view` + `manual-packing-editor`): chọn / nhích / xoay kiện, đưa ra khay chung, đặt
 * từ khay lên xe (kể cả xe khác), hoàn tác / làm lại. Mọi thay đổi ở bộ nhớ tới khi bấm Lưu (một `PUT …/placements`
 * nguyên tử, BE kiểm lại toàn bộ). Bản soạn chỉ khởi tạo MỘT lần từ `initial`: tải lại ngầm không ghi đè chỉnh sửa.
 */
export function PlacementEditor({
  loadPlanId,
  initial,
  openedVersion,
  doors,
  typeNames,
  orders = NO_ORDERS,
  names = NO_NAMES,
  onExit,
}: PlacementEditorProps) {
  const editor = useEditor(initial);
  // Bản nháp của lần mở trước (tải lại trang giữa chừng): hỏi khôi phục, không tự áp
  const [draft, setDraft] = useState(() => loadDraft(loadPlanId, openedVersion, initial));
  const leave = () => {
    clearDraft(loadPlanId);
    onExit();
  };
  const { state, selected } = editor;
  const save = useSaveFlow({
    loadPlanId,
    openedVersion,
    state,
    baseline: editor.baseline,
    doors,
    onReload: editor.reset,
    onSaved: leave,
  });
  const colorMap = useMemo(
    () => buildBoxColorMap([...initial.vehicles.flatMap((v) => v.boxes), ...initial.tray], orders),
    [initial, orders],
  );
  const { issues, rulesOf, serverKeys, serverActive, tones, flaggedSeqs } = useEditorIssues(
    state,
    selected,
    save.serverIssues,
  );
  const guard = useUnsavedGuard(editor.dirty);
  const { dirty } = editor;
  useEffect(() => {
    if (dirty) saveDraft(loadPlanId, openedVersion, state);
  }, [dirty, loadPlanId, openedVersion, state]);
  useEditorKeys(editor);
  const ruleLabels = [
    ...new Set(
      selected.flatMap((ref) => rulesOf.get(ref) ?? []).map((rule) => PLACEMENT_RULE_LABELS[rule]),
    ),
  ];

  const rejectMessage =
    editor.notice && !SILENT_REASONS.has(editor.notice.reason)
      ? (REJECT as Partial<Record<RejectReason, string>>)[editor.notice.reason]
      : undefined;

  const focus = (ref: string) => {
    const found = state.vehicles.find((v) => v.boxes.some((b) => b.ref === ref));
    if (found) editor.selectVehicle(found.seq);
    editor.pickBox(ref, false);
  };

  return (
    <div className="space-y-3">
      <h2 className="text-ink-primary text-sm font-medium">{E.title}</h2>
      <EditorToolbar
        canUndo={editor.canUndo}
        canRedo={editor.canRedo}
        multi={editor.multi}
        selectedCount={selected.length}
        showEmpty={editor.showEmpty}
        computing={editor.computing}
        onUndo={editor.undo}
        onRedo={editor.redo}
        onToggleMulti={() => editor.setMulti((on) => !on)}
        onToggleEmpty={editor.toggleEmpty}
        onSettle={editor.settle}
      />
      <EditorVehicleTabs
        vehicles={state.vehicles}
        selectedSeq={editor.vehicle.seq}
        flaggedSeqs={flaggedSeqs}
        typeNames={typeNames}
        onSelect={editor.selectVehicle}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <EditorMain
          editor={editor}
          colorMap={colorMap}
          orders={orders}
          names={names}
          tones={tones}
          selection={
            <SelectionPanel
              vehicle={editor.vehicle}
              otherVehicles={editor.state.vehicles.filter((v) => v.seq !== editor.vehicle.seq)}
              selected={editor.selected}
              ruleLabels={ruleLabels}
              step={editor.step}
              onStep={editor.setStep}
              onNudge={editor.nudge}
              onRotate={editor.rotate}
              onToTray={() => editor.toTray()}
              onMoveToVehicle={editor.moveToVehicle}
              onSelectPeers={editor.selectPeers}
              onSelectKit={editor.selectKit}
              onDeselect={editor.clearSelection}
            />
          }
        />
        <EditorSidebar
          editor={editor}
          colorMap={colorMap}
          issues={issues}
          serverKeys={serverKeys}
          rulesOf={rulesOf}
          onFocus={focus}
          bottom={
            <CompactOrderLegend
              rows={legendRows(editor.vehicle.boxes, orders, colorMap, names)}
              onAllToTray={editor.allToTray}
              onCompact={editor.compact}
              onOrderToTray={(order) =>
                editor.toTray(
                  editor.vehicle.boxes
                    .filter((box) => (orders.get(box.ref) ?? "") === order)
                    .map((box) => box.ref),
                )
              }
            />
          }
        />
      </div>
      <SaveBar
        dirty={editor.dirty}
        saving={save.saving}
        issueCount={issues.length}
        emptiedSeqs={state.vehicles.filter((v) => v.boxes.length === 0).map((v) => v.seq)}
        tooMany={exceedsPlacementLimits(state)}
        feedback={
          <>
            {draft && !editor.dirty && (
              <Alert tone="info">
                <p>{E.draft.found}</p>
                <div className="mt-2 flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      editor.restore(draft);
                      setDraft(null);
                    }}
                  >
                    {E.draft.restore}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      clearDraft(loadPlanId);
                      setDraft(null);
                    }}
                  >
                    {E.draft.discard}
                  </Button>
                </div>
              </Alert>
            )}
            {rejectMessage && (
              <div role="status">
                <Alert tone="warning">{rejectMessage}</Alert>
              </div>
            )}
            {save.conflict && (
              <ConflictPanel
                kind={save.conflict.kind}
                message={save.conflict.message}
                diff={save.diff}
                ready={save.serverReady}
                failed={save.refreshFailed}
                onRetry={save.retry}
                saving={save.saving}
                onReload={save.reload}
                onOverwrite={save.overwrite}
              />
            )}
            {save.error && (
              <div role="alert">
                <Alert tone="danger">{save.error}</Alert>
              </div>
            )}
            {serverActive.length > 0 && (
              <div role="alert">
                <Alert tone="danger">{E.save.violation(serverActive.length)}</Alert>
              </div>
            )}
          </>
        }
        onSave={save.save}
        onExit={leave}
      />
      <ConfirmDialog
        open={guard.blocked}
        onOpenChange={(open) => {
          if (!open) guard.stay();
        }}
        title={E.discard.title}
        description={E.discard.description}
        confirmLabel={E.discard.confirm}
        cancelLabel={E.discard.keep}
        onConfirm={() => {
          clearDraft(loadPlanId);
          guard.leave();
        }}
      />
    </div>
  );
}
