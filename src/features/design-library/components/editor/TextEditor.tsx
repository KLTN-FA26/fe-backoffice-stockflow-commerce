"use client";

import { useState } from "react";

import { TEXT_TEMPLATE_LABELS as T } from "@/constants";

import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";

import { docOf, EMPTY_DOC } from "@/features/design-library/text/text-doc";

import { Alert } from "@/components/shared/Alert";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { Button } from "@/components/ui/button";

import { useTextFaces } from "../text-fonts";
import { CanvasCard } from "./CanvasCard";
import { PartActions } from "./PartActions";
import { PartList } from "./PartList";
import { PartPanel } from "./PartPanel";
import { SaveBar } from "./SaveBar";
import { TemplateInfo } from "./TemplateInfo";
import { useTextEditor } from "./useTextEditor";
import { useTextSave } from "./useTextSave";

import type { LibraryActions } from "@/features/design-library/lifecycle";
import type { LibraryGroup, LibraryText } from "@/features/design-library/types";

interface TextEditorProps {
  /** `null` = soạn mẫu mới. */
  text: LibraryText | null;
  groups: readonly LibraryGroup[];
  can: LibraryActions;
}

/** Màn soạn một mẫu chữ (docs 12 §4.13 bước 48): khung vẽ bên trái, thuộc tính phần đang chọn bên phải. */
export function TextEditor({ text, groups, can }: TextEditorProps) {
  const [initial] = useState(() => (text ? docOf(text) : EMPTY_DOC));
  const editor = useTextEditor(initial);
  const save = useTextSave(text, editor);
  const ready = useTextFaces(editor.doc.parts);
  const guard = useUnsavedGuard(save.dirty);
  const { selected } = editor;
  const { current } = save;
  useBreadcrumbLabel(current?.id, current?.name);

  return (
    <div className="surface-soft surface-compact space-y-4 pb-24">
      <h1 className="sr-only">{current ? T.editTitle(current.name) : T.createTitle}</h1>
      {save.conflict && (
        <Alert tone="warning">
          <span className="text-ink-primary">{T.conflict}</span>{" "}
          <Button type="button" variant="link" size="sm" onClick={() => void save.reload()}>
            {T.reload}
          </Button>
        </Alert>
      )}
      {save.error && (
        <div role="alert">
          <Alert tone="danger">{save.error}</Alert>
        </div>
      )}
      <TemplateInfo form={save.form} groups={groups} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <CanvasCard editor={editor} ready={ready} />
        <DetailPanel title={T.panel}>
          <div className="space-y-3">
            <PartList editor={editor} />
            {selected ? (
              <>
                <PartPanel key={selected.id} part={selected} editor={editor} ready={ready} />
                <PartActions part={selected} editor={editor} ready={ready} />
              </>
            ) : (
              <p className="text-ink-secondary text-sm">{T.panelEmpty}</p>
            )}
          </div>
        </DetailPanel>
      </div>
      <SaveBar
        editor={editor}
        save={save}
        ready={ready}
        canSave={current ? can.update : can.create}
        canShow={can.update}
      />
      <ConfirmDialog
        open={guard.blocked}
        onOpenChange={(open) => !open && guard.stay()}
        title={T.leaveTitle}
        description={T.leaveDescription}
        confirmLabel={T.leave}
        cancelLabel={T.stay}
        onConfirm={guard.leave}
      />
    </div>
  );
}
