"use client";

import { DESIGN_LIBRARY_SAMPLE, LIBRARY_SAMPLE_LABELS as S } from "@/constants";

import { textIncludes } from "@/lib/text-match";

import { useLibraryItems, useLibrarySamples } from "@/features/design-library/queries";
import { pieceFrom, pieceOf } from "@/features/design-library/sample/sample-doc";

import type { DesignLibraryTab, SampleRole } from "@/constants";
import type { DocPiece } from "@/features/design-library/sample/sample-doc";

/** Một lần tải là đủ kho (`Pages.MAX_PAGE_SIZE` của BE), rồi tìm ngay trên màn. */
const ALL = { page: 0, size: 200, sort: "name,asc" } as const;

/** Một lựa chọn trong hộp: một hình, hoặc cả bộ khung của một mẫu. */
export interface Pickable {
  key: string;
  label: string;
  isHidden: boolean;
  /** Hình vẽ trong ô; `colours` là màu gốc, vắng thì tô theo màu của mẫu đang soạn. */
  shown: DocPiece;
  colours?: readonly string[];
  pieces: () => DocPiece[];
}

/** Những gì chọn được cho một vai: một tab của kho, hoặc hình các mẫu khác đang giữ (kèm chỗ chữ đã khai sẵn). */
export function usePickables(role: SampleRole, from: DesignLibraryTab, search: string) {
  const isSample = from === DESIGN_LIBRARY_SAMPLE;
  const items = useLibraryItems(
    { ...ALL, kind: isSample ? "ELEMENT" : from },
    { enabled: !isSample },
  );
  const samples = useLibrarySamples(ALL, { enabled: isSample });
  const query = isSample ? samples : items;

  const all: Pickable[] = isSample
    ? (samples.data?.items ?? []).flatMap((sample) => {
        const own = sample.pieces.filter((piece) => piece.role === role);
        const isHidden = sample.status === "INACTIVE";
        const [first] = own;
        const whole =
          first && own.length > 1
            ? [
                {
                  key: sample.id,
                  label: S.frameSet(sample.name, own.length),
                  isHidden,
                  shown: { ...pieceOf(first), id: sample.id },
                  pieces: () => own.map(pieceOf),
                },
              ]
            : [];
        return [
          ...whole,
          ...own.map((piece, i) => ({
            key: `${sample.id}:${i}`,
            label: S.pieceOf(piece.name, sample.name),
            isHidden,
            shown: { ...pieceOf(piece), id: `${sample.id}:${i}` },
            pieces: () => [pieceOf(piece)],
          })),
        ];
      })
    : (items.data?.items ?? []).map((row) => ({
        key: row.id,
        label: row.name,
        isHidden: row.status === "INACTIVE",
        shown: { ...pieceFrom(role, row), id: row.id, room: null },
        colours: row.colours,
        pieces: () => [pieceFrom(role, row)],
      }));

  return {
    options: all.filter(({ label }) => textIncludes(label, search)),
    isPending: query.isPending,
    isError: query.isError,
    retry: () => void query.refetch(),
  };
}
