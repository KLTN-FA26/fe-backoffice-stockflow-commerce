"use client";

import { useState } from "react";

import { ADMIN_ROUTES, DESIGN_LIBRARY_LABELS as L, LIBRARY_SAMPLE_LABELS as S } from "@/constants";

import { ApiError } from "@/lib/api/error";

import { getLibrarySample } from "@/features/design-library/api-samples";
import { LIBRARY_FIELD_CODES, libraryErrorMessage } from "@/features/design-library/errors";
import { useSaveLibrarySample, useSetLibraryItemStatus } from "@/features/design-library/mutations";
import { isSameBody, sampleBodyOf, withKept } from "@/features/design-library/sample/sample-body";
import { piecesUsed, sampleDocOf } from "@/features/design-library/sample/sample-doc";

import { toast } from "@/components/shared/Toast";

import type { SampleDoc } from "@/features/design-library/sample/sample-doc";
import type { LibraryEntry, LibrarySample } from "@/features/design-library/types";
import type { ComposerState } from "./useSampleComposer";

/** BE chỉ đúng phần sai: `pieces[1].room`. */
const PIECE_FIELD = /^pieces\[(\d+)\]/;

/** Lưu mẫu ghép và hiện mẫu cho khách; giữ `version` của lần lưu gần nhất. */
export function useSampleSave(initial: LibrarySample | null, composer: ComposerState) {
  const { doc } = composer;
  const [current, setCurrent] = useState<LibraryEntry | null>(initial);
  // Bản vừa mở, kể cả bản nhân bản: chưa đổi gì thì rời trang không hỏi
  const [saved, setSaved] = useState(() => sampleBodyOf(doc));
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const save = useSaveLibrarySample();
  const activate = useSetLibraryItemStatus();
  const dirty = !isSameBody(sampleBodyOf(doc), saved);

  const fail = (failure: unknown, sent: SampleDoc) => {
    const message = libraryErrorMessage(failure);
    if (!(failure instanceof ApiError)) return setError(message);
    if (failure.code === "OPTIMISTIC_LOCK") return setConflict(true);
    const [path = "", reason] = Object.entries(failure.fieldErrors ?? {})[0] ?? [];
    if (LIBRARY_FIELD_CODES[failure.code] === "name")
      return composer.refuseName(sent.name, message);
    if (path === "name") return composer.refuseName(sent.name, reason ?? message);
    const piece = piecesUsed(sent)[Number(PIECE_FIELD.exec(path)?.[1] ?? NaN)];
    setError(piece && reason ? S.serverProblem(piece.name, reason) : (reason ?? message));
  };

  const show = (row: LibraryEntry) =>
    activate.mutate(
      { kind: "SAMPLE", id: row.id, version: row.version, active: true },
      {
        onSuccess: (shown) => {
          setCurrent(shown);
          toast.success(L.shown(shown.name));
        },
        onError: (failure) => fail(failure, doc),
      },
    );

  const submit = (thenShow: boolean) => {
    setError(null);
    if (current && !dirty) {
      if (thenShow) show(current);
      return;
    }
    save.mutate(
      { current, body: sampleBodyOf(doc) },
      {
        onSuccess: (sample) => {
          // Đổi địa chỉ, không đổi trang: tải lại thì mở đúng mẫu vừa tạo
          if (!current)
            window.history.replaceState(
              null,
              "",
              ADMIN_ROUTES.designLibrary.sampleDetail(sample.id),
            );
          setCurrent(sample);
          composer.setDoc((now) => withKept(now, doc, sample));
          setSaved(sampleBodyOf(withKept(doc, doc, sample)));
          if (thenShow) show(sample);
          else toast.success(sample.status === "ACTIVE" ? S.savedShown : S.savedDraft);
        },
        onError: (failure) => fail(failure, doc),
      },
    );
  };

  const reload = async () => {
    if (!current) return;
    setConflict(false);
    try {
      const sample = await getLibrarySample(current.id);
      const next = sampleDocOf(sample);
      composer.setDoc(next);
      setCurrent(sample);
      setSaved(sampleBodyOf(next));
      setError(null);
    } catch (failure) {
      setError(libraryErrorMessage(failure));
    }
  };

  return {
    current,
    dirty,
    error,
    conflict,
    pending: save.isPending || activate.isPending,
    submit,
    reload,
  };
}
export type SampleSaveState = ReturnType<typeof useSampleSave>;
