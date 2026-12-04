"use client";

import { useState } from "react";

import { UI_LABELS } from "@/constants";
import { MoreToggle } from "@/components/shared/MoreToggle";

import { ColorLegend } from "../detail/ColorLegend";

import { EditorViewer } from "./EditorViewer";

import type { BoxTone } from "../../lib/editor-scene";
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
  tones,
}: {
  editor: EditorModel;
  colorMap: ColorMap;
  tones: ReadonlyMap<string, BoxTone>;
}) {
  const { vehicle } = editor;
  const [help, setHelp] = useState(false);
  const partNames = [...new Set(vehicle.boxes.map((box) => box.partName))].sort((a, b) =>
    a.localeCompare(b, "vi"),
  );
  return (
    <div className="space-y-3">
      <EditorViewer
        vehicle={vehicle}
        colorMap={colorMap}
        tones={tones}
        ghosts={editor.ghosts}
        activeGhostId={editor.activeSpot}
        emptySpaces={editor.emptyShown}
        activeSpaceId={editor.activeSpace}
        onBoxPick={editor.pickBox}
        onGhostPlace={editor.placeGhost}
        onBackgroundClick={editor.clearPicked}
      />
      <ColorLegend partNames={partNames} colorMap={colorMap} />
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
