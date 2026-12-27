"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ADMIN_ROUTES, DESIGN_LIBRARY_LABELS as L, TEXT_TEMPLATE_LABELS as T } from "@/constants";

import { ApiError } from "@/lib/api/error";

import { getLibraryText } from "@/features/design-library/api-texts";
import { LIBRARY_FIELD_CODES, libraryErrorMessage } from "@/features/design-library/errors";
import { useSaveLibraryText, useSetLibraryItemStatus } from "@/features/design-library/mutations";
import { libraryItemInputSchema } from "@/features/design-library/schemas";
import { docOf, templateOf } from "@/features/design-library/text/text-doc";

import { toast } from "@/components/shared/Toast";

import type { TextDoc } from "@/features/design-library/text/text-doc";
import type { LibraryEntry, LibraryItemInput, LibraryText } from "@/features/design-library/types";
import type { TextEditorState } from "./useTextEditor";

const valuesOf = (text: LibraryText | null): LibraryItemInput => ({
  name: text?.name ?? "",
  groupId: text?.groupId ?? "",
  sortOrder: text ? String(text.sortOrder) : "",
});
/** BE chỉ đúng phần sai: `parts[2].sizePt`. */
const PART_FIELD = /^parts\[(\d+)\]/;

/** Lưu mẫu chữ và hiện mẫu trong studio; giữ `version` của lần lưu gần nhất. */
export function useTextSave(initial: LibraryText | null, editor: TextEditorState) {
  const [current, setCurrent] = useState<LibraryEntry | null>(initial);
  const [savedDoc, setSavedDoc] = useState<TextDoc>(editor.doc);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const save = useSaveLibraryText();
  const activate = useSetLibraryItemStatus();
  const form = useForm<LibraryItemInput>({
    resolver: zodResolver(libraryItemInputSchema),
    defaultValues: valuesOf(initial),
  });
  const { isDirty } = form.formState;
  const dirty = isDirty || editor.doc !== savedDoc;

  const fail = (failure: unknown) => {
    const message = libraryErrorMessage(failure);
    if (!(failure instanceof ApiError)) return setError(message);
    if (failure.code === "OPTIMISTIC_LOCK") return setConflict(true);
    const field = LIBRARY_FIELD_CODES[failure.code];
    if (field) return form.setError(field, { type: "server", message }, { shouldFocus: true });
    const [path, reason] = Object.entries(failure.fieldErrors ?? {})[0] ?? [];
    const part = editor.doc.parts[Number(PART_FIELD.exec(path ?? "")?.[1] ?? NaN)];
    if (part) editor.select(part.id);
    setError(reason ?? message);
  };

  const show = (row: LibraryEntry) =>
    activate.mutate(
      { kind: "TEXT", id: row.id, version: row.version, active: true },
      {
        onSuccess: (shown) => {
          setCurrent(shown);
          toast.success(L.shown(shown.name));
        },
        onError: fail,
      },
    );

  const submit = (thenShow: boolean) =>
    form.handleSubmit((values) => {
      setError(null);
      if (current && !dirty) {
        if (thenShow) show(current);
        return;
      }
      const { doc } = editor;
      save.mutate(
        { current, values, ...templateOf(doc, editor.kit) },
        {
          onSuccess: (text) => {
            // Đổi địa chỉ trước khi hết "chưa lưu": trang giữ nguyên cùng các bước hoàn tác, tải lại thì mở đúng mẫu
            if (!current)
              window.history.replaceState(null, "", ADMIN_ROUTES.designLibrary.textDetail(text.id));
            setCurrent(text);
            setSavedDoc(doc);
            form.reset(valuesOf(text));
            if (thenShow) show(text);
            else toast.success(text.status === "ACTIVE" ? T.savedShown : T.savedDraft);
          },
          onError: fail,
        },
      );
    })();

  const reload = async () => {
    if (!current) return;
    try {
      const text = await getLibraryText(current.id);
      const doc = docOf(text);
      editor.reset(doc);
      setCurrent(text);
      setSavedDoc(doc);
      form.reset(valuesOf(text));
      setConflict(false);
      setError(null);
    } catch (failure) {
      setConflict(false);
      setError(libraryErrorMessage(failure));
    }
  };

  return {
    form,
    current,
    dirty,
    error,
    conflict,
    pending: save.isPending || activate.isPending,
    submit,
    reload,
  };
}

export type TextSaveState = ReturnType<typeof useTextSave>;
