"use client";

import { useMemo } from "react";

import { hoverTags } from "../../lib/box-colors";

import { EditorViewer } from "./EditorViewer";

import type { ReactNode } from "react";
import type { BoxTone } from "../../lib/editor-scene";
import type { NameByRef, OrderByRef } from "../../lib/box-colors";
import type { ColorMap } from "../../lib/palette";
import type { EditorModel } from "../../editor/use-editor";

/**
 * Cột chính: khung 3D của xe đang chỉnh và, ngay dưới đó, bảng điều khiển kiện đang chọn (`selection`; không chọn kiện nào
 * thì không hiện gì). Chú giải đơn / thùng nằm ở cuối cột phải; lý do thao tác bị từ chối hiện ở thanh lưu dính đáy.
 */
export function EditorMain({
  editor,
  colorMap,
  orders,
  names,
  tones,
  selection,
}: {
  editor: EditorModel;
  colorMap: ColorMap;
  orders: OrderByRef;
  names: NameByRef;
  tones: ReadonlyMap<string, BoxTone>;
  /** Bảng kiện đang chọn, đặt dưới khung 3D. */
  selection?: ReactNode;
}) {
  const { vehicle } = editor;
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
      {selection}
    </div>
  );
}
