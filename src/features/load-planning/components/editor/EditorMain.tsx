"use client";

import { useMemo, useState } from "react";

import { UI_LABELS } from "@/constants";
import { MoreToggle } from "@/components/shared/MoreToggle";

import { hoverTags, legendRows } from "../../lib/box-colors";
import { ColorLegend } from "../detail/ColorLegend";

import { EditorViewer } from "./EditorViewer";

import type { BoxTone } from "../../lib/editor-scene";
import type { NameByRef, OrderByRef } from "../../lib/box-colors";
import type { ColorMap } from "../../lib/palette";
import type { EditorModel } from "../../editor/use-editor";

const E = UI_LABELS.loadPlan.editor;

/**
 * Cột chính: khung 3D của xe đang chỉnh, chú giải màu và hướng dẫn (thu gọn, đóng mặc định). Bảng điều khiển kiện đang chọn
 * nằm ở đầu cột phải (không bị đẩy xuống dưới màn) và lý do thao tác bị từ chối hiện ở thanh lưu dính đáy.
 */
export function EditorMain({
  editor,
  colorMap,
  orders,
  names,
  tones,
}: {
  editor: EditorModel;
  colorMap: ColorMap;
  orders: OrderByRef;
  names: NameByRef;
  tones: ReadonlyMap<string, BoxTone>;
}) {
  const { vehicle } = editor;
  const [help, setHelp] = useState(false);
  const tags = useMemo(() => hoverTags(names, orders), [names, orders]);
  return (
    <div className="space-y-3">
      <EditorViewer
        vehicle={vehicle}
        colorMap={colorMap}
        tags={tags}
        tones={tones}
        ghosts={editor.ghosts}
        activeGhostId={editor.activeSpot}
        emptySpaces={editor.emptyShown}
        activeSpaceId={editor.activeSpace}
        onBoxPick={editor.pickBox}
        onGhostPlace={editor.placeGhost}
        onBackgroundClick={editor.clearPicked}
      />
      <ColorLegend rows={legendRows(vehicle.boxes, orders, colorMap, names)} />
      <div>
        <MoreToggle
          label={E.helpToggle}
          openLabel={E.helpToggle}
          open={help}
          onOpenChange={setHelp}
          controls="editor-help"
        />
        <p id="editor-help" hidden={!help} className="text-ink-tertiary pt-1 text-xs">
          {E.description}
        </p>
      </div>
    </div>
  );
}
