"use client";

import { productRows } from "../../editor/selectors";

import { CartonList } from "./CartonList";
import { EmptySpacesPanel } from "./EmptySpacesPanel";
import { IssuesPanel } from "./IssuesPanel";
import { LinesPanel } from "./LinesPanel";
import { SelectionPanel } from "./SelectionPanel";
import { TrayPanel } from "./TrayPanel";

import type { PlacementRule } from "@/constants";
import type { EditorIssue } from "../../editor/precheck";
import type { ColorMap } from "../../lib/palette";
import type { EditorModel } from "../../editor/use-editor";

/**
 * Cột phải: kiện đang chọn (nhích / xoay / chuyển — ở ĐẦU cột để luôn thấy, không phải cuộn), khay chung, mặt hàng trên xe
 * (→ Khay), danh sách kiện, khoảng trống (khi xem chỗ trống) và kết quả kiểm tra trước khi lưu.
 */
export function EditorSidebar({
  editor,
  colorMap,
  issues,
  serverKeys,
  rulesOf,
  ruleLabels,
  onFocus,
}: {
  editor: EditorModel;
  colorMap: ColorMap;
  issues: readonly EditorIssue[];
  serverKeys: ReadonlySet<string>;
  rulesOf: ReadonlyMap<string, readonly PlacementRule[]>;
  /** Vi phạm (đã dịch) của các kiện đang chọn. */
  ruleLabels: readonly string[];
  onFocus: (ref: string) => void;
}) {
  const flaggedKeys = new Set(
    editor.lines
      .filter((line) => line.parcels.some((p) => rulesOf.has(p.ref)))
      .map((line) => line.key),
  );
  return (
    <div className="space-y-3">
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
      {editor.emptyShown && (
        <EmptySpacesPanel
          spaces={editor.emptyShown}
          activeId={editor.activeSpace}
          onActive={editor.setActiveSpace}
        />
      )}
      <TrayPanel
        lines={editor.lines}
        colorMap={colorMap}
        selectedKey={editor.trayLine?.key ?? null}
        flaggedKeys={flaggedKeys}
        orientation={editor.orientation}
        preferred={editor.preferred}
        overweight={editor.overweight}
        ghosts={editor.ghosts}
        vehicleSeq={editor.vehicle.seq}
        onPlace={editor.placeGhost}
        onActiveSpot={editor.setActiveSpot}
        computing={editor.computing}
        onPick={editor.pickTrayLine}
        onOrientation={editor.setOrientation}
      />
      <LinesPanel
        rows={productRows(editor.vehicle)}
        colorMap={colorMap}
        selected={editor.selected}
        onMoveOut={editor.toTray}
      />
      <CartonList
        vehicle={editor.vehicle}
        selected={editor.selected}
        flaggedRefs={new Set(rulesOf.keys())}
        onPick={editor.pickBox}
      />
      <IssuesPanel state={editor.state} issues={issues} serverKeys={serverKeys} onFocus={onFocus} />
    </div>
  );
}
