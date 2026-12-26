"use client";

import { TEXT_TEMPLATE_LABELS as T } from "@/constants";

import { docProblem } from "@/features/design-library/text/problems";
import { coloursOf } from "@/features/design-library/text/text-doc";

import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { Button } from "@/components/ui/button";

import type { TextEditorState } from "./useTextEditor";
import type { TextSaveState } from "./useTextSave";

interface SaveBarProps {
  editor: TextEditorState;
  save: TextSaveState;
  /** Phông đã nạp: chưa đo được chữ thì chưa tính được chỗ của các phần. */
  ready: boolean;
  /** Được lưu mẫu này (tạo mới hoặc sửa). */
  canSave: boolean;
  /** Được hiện mẫu trong studio (`UPDATE`). */
  canShow: boolean;
}

/** Thanh dưới: số phần, màu, phông của mẫu (hoặc vì sao chưa lưu được) và các nút lưu. */
export function SaveBar({ editor, save, ready, canSave, canShow }: SaveBarProps) {
  const { doc } = editor;
  const problem = docProblem(doc);
  const fonts = new Set(doc.parts.map((part) => part.fontCode)).size;
  const shown = save.current?.status === "ACTIVE";
  const blocked = problem !== null || !ready || !canSave || save.pending || save.conflict;
  const nothing = save.current !== null && !save.dirty;
  return (
    <FormBottomBar
      note={
        <>
          <span className="tabular-nums">
            {T.summary(doc.parts.length, coloursOf(doc).length, fonts)}
          </span>
          {/* Mẫu trống thì khung soạn đã nói, không báo lỗi ngay lúc mở trang */}
          {problem && doc.parts.length > 0 && (
            <span role="alert" className="text-danger ml-2 font-medium">
              {problem}
            </span>
          )}
        </>
      }
    >
      <Button
        type="button"
        variant={shown ? "default" : "outline"}
        className={shown ? FORM_BAR_ACTION_CLASS.primary : FORM_BAR_ACTION_CLASS.outline}
        disabled={blocked || nothing}
        title={nothing ? T.nothingToSave : undefined}
        onClick={() => void save.submit(false)}
      >
        {shown ? T.save : T.saveDraft}
      </Button>
      {!shown && (
        <Button
          type="button"
          className={FORM_BAR_ACTION_CLASS.primary}
          disabled={blocked || !canShow}
          onClick={() => void save.submit(true)}
        >
          {T.show}
        </Button>
      )}
    </FormBottomBar>
  );
}
