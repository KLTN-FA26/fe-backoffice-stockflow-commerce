"use client";

import { useMemo, useState } from "react";

import { SAMPLE_LAYOUT_ROLES } from "@/constants";

import { sampleProblems } from "@/features/design-library/sample/problems";

import type { SampleRole } from "@/constants";
import type { DocPiece, SampleDoc } from "@/features/design-library/sample/sample-doc";

type Change = Partial<SampleDoc> | ((doc: SampleDoc) => Partial<SampleDoc>);

/** Bản đang soạn và mọi cách sửa nó. */
export function useSampleComposer(initial: SampleDoc) {
  const [doc, setDoc] = useState(initial);
  /** Tên máy chủ vừa từ chối; đổi tên là hết. */
  const [refused, setRefused] = useState<{ name: string; message: string } | null>(null);
  const problems = useMemo(() => sampleProblems(doc), [doc]);
  const change = (values: Change) =>
    setDoc((now) => ({ ...now, ...(typeof values === "function" ? values(now) : values) }));
  const changePieces = (next: (pieces: readonly DocPiece[]) => readonly DocPiece[]) =>
    change(({ pieces }) => ({ pieces: next(pieces) }));

  return {
    doc,
    setDoc,
    change,
    problems,
    nameError: refused?.name === doc.name ? refused.message : undefined,
    refuseName: (name: string, message: string) => setRefused({ name, message }),
    changePiece: (id: string, values: Partial<DocPiece>) =>
      changePieces((pieces) =>
        pieces.map((piece) => (piece.id === id ? { ...piece, ...values } : piece)),
      ),
    removePiece: (id: string) => changePieces((pieces) => pieces.filter((one) => one.id !== id)),
    /** Đổi chỗ với hình cùng vai đứng ngay trước: studio thử hình đứng trước trước. */
    movePieceUp: (id: string) =>
      changePieces((pieces) => {
        const at = pieces.findIndex((piece) => piece.id === id);
        const piece = pieces[at];
        const before = pieces.findLastIndex((one, i) => i < at && one.role === piece?.role);
        const other = pieces[before];
        return piece && other ? pieces.with(at, other).with(before, piece) : pieces;
      }),
    /**
     * Đặt hình vừa chọn: thay `instead`, hoặc thêm vào. Chọn cả bộ (khung của một mẫu khác) thì thay hết hình cùng vai.
     * BR-30: có khung thì chữ nằm trên nền trống, nên nền nhãn về để trống.
     */
    placePieces: (role: SampleRole, picked: readonly DocPiece[], instead?: string) =>
      change(({ layout, pieces, labelFill }) => {
        const max = SAMPLE_LAYOUT_ROLES[layout].find((one) => one.role === role)?.max ?? 1;
        const [first] = picked;
        const same = pieces.filter((piece) => piece.role === role);
        const others = pieces.filter((piece) => piece.role !== role);
        const next =
          picked.length !== 1 || !first
            ? picked
            : instead
              ? same.map((piece) => (piece.id === instead ? first : piece))
              : [...same, first];
        return {
          pieces: [...others, ...next.slice(0, max)],
          labelFill: role === "FRAME" ? "PAPER" : labelFill,
        };
      }),
  };
}
export type ComposerState = ReturnType<typeof useSampleComposer>;
