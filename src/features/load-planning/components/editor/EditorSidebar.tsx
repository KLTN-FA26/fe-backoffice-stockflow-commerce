"use client";

import { productRows } from "../../editor/selectors";

import { CartonList } from "./CartonList";
import { EmptySpacesPanel } from "./EmptySpacesPanel";
import { IssuesPanel } from "./IssuesPanel";
import { LinesPanel } from "./LinesPanel";
import { TrayPanel } from "./TrayPanel";

import type { ReactNode } from "react";
import type { PlacementRule } from "@/constants";
import type { EditorIssue } from "../../editor/precheck";
import type { ColorMap } from "../../lib/palette";
import type { EditorModel } from "../../editor/use-editor";

/**
 * Cột phải, từ trên xuống: mặt hàng trên xe (→ Khay), khoảng trống (khi xem chỗ trống), khay chung, danh sách kiện, kết quả
 * kiểm tra trước khi lưu và `bottom` (chú giải "Đơn hàng trên xe"). Bảng kiện đang chọn nằm dưới khung 3D (`EditorMain`).
 */
export function EditorSidebar({
  editor,
  colorMap,
  issues,
  serverKeys,
  rulesOf,
  onFocus,
  bottom,
}: {
  editor: EditorModel;
  colorMap: ColorMap;
  issues: readonly EditorIssue[];
  serverKeys: ReadonlySet<string>;
  rulesOf: ReadonlyMap<string, readonly PlacementRule[]>;
  onFocus: (ref: string) => void;
  /** Khung cuối cột (chú giải "Đơn hàng trên xe"). */
  bottom?: ReactNode;
}) {
  const flaggedKeys = new Set(
    editor.lines
      .filter((line) => line.parcels.some((p) => rulesOf.has(p.ref)))
      .map((line) => line.key),
  );
  return (
    <div className="space-y-3">
      <LinesPanel
        rows={productRows(editor.vehicle)}
        colorMap={colorMap}
        selected={editor.selected}
        onMoveOut={editor.toTray}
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
      <CartonList
        vehicle={editor.vehicle}
        selected={editor.selected}
        flaggedRefs={new Set(rulesOf.keys())}
        onPick={editor.pickBox}
      />
      <IssuesPanel state={editor.state} issues={issues} serverKeys={serverKeys} onFocus={onFocus} />
      {bottom}
    </div>
  );
}
