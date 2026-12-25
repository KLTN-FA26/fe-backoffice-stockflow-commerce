"use client";

import { useEffect, useRef, useState } from "react";

import { readLibraryFile } from "@/features/design-library/api";
import { libraryErrorMessage } from "@/features/design-library/errors";
import { libraryFileProblem } from "@/features/design-library/selectors";

import type { DesignLibraryDrawingKind } from "@/constants";
import type { LibraryDrawingData } from "@/features/design-library/types";

interface Reading {
  file: File | null;
  pending: boolean;
  /** Mọi lý do file chưa dùng được — của form, của BE hoặc lỗi mạng. */
  problems: readonly string[];
  drawing: LibraryDrawingData | null;
}
const NOTHING: Reading = { file: null, pending: false, problems: [], drawing: null };

/**
 * Đọc thử file SVG vừa chọn (BE `readings`, không lưu gì). Chọn file khác thì lần đọc trước bị huỷ, kết quả về muộn không
 * ghi đè file đang chọn.
 */
export function useLibraryReading(kind: DesignLibraryDrawingKind) {
  const [reading, setReading] = useState<Reading>(NOTHING);
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);

  const choose = async (file: File | null) => {
    current.current?.abort();
    if (!file) return setReading(NOTHING);
    const problem = libraryFileProblem(file);
    if (problem) return setReading({ ...NOTHING, file, problems: [problem] });
    const controller = new AbortController();
    current.current = controller;
    setReading({ ...NOTHING, file, pending: true });
    try {
      const { problems, drawing } = await readLibraryFile(file, kind, controller.signal);
      if (controller.signal.aborted) return;
      const refused = problems.length > 0 || !drawing;
      setReading({
        ...NOTHING,
        file,
        problems: problems.map(({ message }) => message),
        drawing: refused ? null : drawing,
      });
    } catch (error: unknown) {
      if (!controller.signal.aborted)
        setReading({ ...NOTHING, file, problems: [libraryErrorMessage(error)] });
    }
  };

  return { ...reading, choose };
}

export type LibraryReadingState = ReturnType<typeof useLibraryReading>;
